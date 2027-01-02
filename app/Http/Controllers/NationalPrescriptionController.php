<?php

namespace App\Http\Controllers;

use App\Http\Requests\NationalPrescriptionRequest as Request;
use App\Models\NationalPrescriptionConfig;
use App\Models\NationalPrescriptionDoctor;
use App\Models\NationalPrescriptionSync as Sync;
use App\Policies\NationalPrescriptionPolicy;
use App\Repositories\NationalPrescriptionRepository;
use App\Services\NationalPrescription\Gateway;
use App\Services\NationalPrescription\Workflow;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class NationalPrescriptionController extends Controller
{
    public function __construct(private NationalPrescriptionRepository $orders, private Workflow $workflow) {}

    public function index(Request $request): JsonResponse
    {
        $facility = $request->user()->csytid;
        $filters = $request->validated();
        $list = $this->orders->orders($facility)->leftJoin('national_prescription_syncs as s', 's.order_id', '=', 'p.id')
            ->when($filters['from'] ?? null, fn ($query, $date) => $query->whereDate('p.ngaytao', '>=', $date))
            ->when($filters['to'] ?? null, fn ($query, $date) => $query->whereDate('p.ngaytao', '<=', $date))
            ->when(isset($filters['status']), fn ($query) => $query->whereRaw('COALESCE(s.sync_status, 0) = ?', [$filters['status']]));
        if ($term = ($filters['q'] ?? null)) {
            $list->where(function ($query) use ($term) {
                $query->where('s.national_prescription_code', 'like', '%'.$term.'%');
                if (preg_match('/^(?:DT)?(\d+)$/iD', $term, $matches)) {
                    $query->orWhere('p.id', (int) $matches[1]);
                }
            });
        }

        $stats = $this->orders->orders($facility)->leftJoin('national_prescription_syncs as s', 's.order_id', '=', 'p.id')
            ->whereNull('p.deleted_at')->selectRaw('COALESCE(s.sync_status, 0) as status, COUNT(*) as total')
            ->groupByRaw('COALESCE(s.sync_status, 0)')->pluck('total', 'status');

        return $this->respond([
            'enabled' => (bool) config('national_prescription.enabled'),
            'signatureRequired' => (bool) config('national_prescription.require_signature'),
            'stats' => $stats,
            'orders' => $list->orderByDesc('p.id')->paginate(25, [
                'p.id', 'p.ngaytao', 'p.deleted_at', 's.national_prescription_code', 's.sync_status',
                's.retry_count', 's.error_message', 's.synced_at', 's.queued_at', 's.change_request',
            ]),
        ]);
    }

    public function show(Request $request, int $order): JsonResponse
    {
        $facility = $request->user()->csytid;
        $record = $this->orders->orders($facility)->where('p.id', $order)->first(['p.*']);
        abort_unless($record !== null, 404);
        abort_unless(app(NationalPrescriptionPolicy::class)->manageOrder($request->user(), $record), 403);
        $sync = Sync::where(['csytid' => $facility, 'order_id' => $order])->first();

        return $this->respond([
            'lines' => $this->orders->lines($facility, $order)->get(['l.id', 'l.mathuoc', 'l.tenthuoc', 'l.soluong', 'l.cachdung', 'd.ma_thuoc_quoc_gia']),
            'reason' => $sync?->cancel_reason,
            'logs' => $this->logsQuery($facility)->where('order_id', $order)->limit(50)->get(),
        ]);
    }

    public function configuration(Request $request): JsonResponse
    {
        $facility = $request->user()->csytid;
        $config = NationalPrescriptionConfig::where('csytid', $facility)->first();
        $doctor = NationalPrescriptionDoctor::where(['csytid' => $facility, 'user_id' => $request->user()->id])->first();

        return $this->respond([
            'config' => $config?->only(['facility_code', 'code_prefix', 'lookup_app', 'treatment_code', 'auto_send']),
            'doctor' => $doctor?->only(['doctor_code', 'token_expires_at', 'linked_at']),
            'doctorName' => $request->user()->name,
        ]);
    }

    public function saveConfig(Request $request): JsonResponse
    {
        $facility = $request->user()->csytid;
        $data = array_filter($request->validated(), fn ($value) => $value !== null);
        $data['code_prefix'] = strtolower($data['code_prefix']);
        DB::transaction(function () use ($facility, $request, $data) {
            $config = NationalPrescriptionConfig::where('csytid', $facility)->lockForUpdate()->first();
            if ($config && ($data['code_prefix'] !== $config->code_prefix || $data['facility_code'] !== $config->facility_code)
                && Sync::where('csytid', $facility)->whereNull('cancelled_at')->exists()) {
                throw ValidationException::withMessages(['facility_code' => 'Đã có đơn hoàn tất. Cần đối soát trước khi đổi mã cơ sở.']);
            }
            NationalPrescriptionConfig::updateOrCreate(['csytid' => $facility], $data);
            NationalPrescriptionDoctor::where('csytid', $facility)->update(['token' => null, 'token_expires_at' => null]);
            $this->orders->log($facility, null, $request->user()->id, 'SAVE_CONFIG');
        }, 3);

        return $this->respond(['saved' => true]);
    }

    public function saveDoctor(Request $request): JsonResponse
    {
        $facility = $request->user()->csytid;
        $user = $request->user()->id;
        $data = array_filter($request->validated(), fn ($value) => $value !== null);
        $doctor = NationalPrescriptionDoctor::where(['csytid' => $facility, 'user_id' => $user])->first();
        if ($doctor && $doctor->doctor_code !== $data['doctor_code'] && ! isset($data['password'])) {
            throw ValidationException::withMessages(['password' => 'Cần nhập mật khẩu khi đổi mã bác sĩ.']);
        }
        NationalPrescriptionDoctor::updateOrCreate(['csytid' => $facility, 'user_id' => $user],
            $data + ['token' => null, 'token_expires_at' => null,
                'linked_at' => $doctor?->doctor_code === $data['doctor_code'] ? $doctor->linked_at : null]);
        $this->orders->log($facility, null, $user, 'SAVE_DOCTOR');

        return $this->respond(['saved' => true]);
    }

    public function connection(Request $request, Gateway $gateway): JsonResponse
    {
        $facility = $request->user()->csytid;
        $user = $request->user()->id;
        $action = $request->validated('action');
        $config = NationalPrescriptionConfig::where('csytid', $facility)->first();
        $doctor = NationalPrescriptionDoctor::where(['csytid' => $facility, 'user_id' => $user])->first();
        if (! config('national_prescription.enabled') || ! $config
            || ($action === 'DOCTOR' ? ! $doctor?->password : ! $config->password)
            || (in_array($action, ['LINK', 'UNLINK'], true) && ! $doctor)) {
            throw ValidationException::withMessages(['connection' => 'Cần bật kết nối và điền đúng thông tin xác thực trước khi thực hiện.']);
        }
        if ($action === 'UNLINK' && Sync::where('csytid', $facility)->whereNull('cancelled_at')
            ->whereIn('sync_status', [Sync::DRAFT, Sync::SENDING, Sync::FAILED, Sync::UNKNOWN])->exists()) {
            throw ValidationException::withMessages(['connection' => 'Còn đơn đang chờ gửi hoặc đối soát.']);
        }

        try {
            $response = $action === 'DOCTOR' ? $gateway->authenticateDoctor($config, $doctor) : $gateway->authenticateFacility($config);
            $token = $response->ok() ? $response->json('token') : null;
            $this->orders->log($facility, null, $user, $action === 'DOCTOR' ? 'DOCTOR_AUTH' : 'FACILITY_AUTH', $response->status());
            if (! is_string($token) || blank($token)) {
                throw ValidationException::withMessages(['connection' => 'Cổng chưa xác nhận thông tin xác thực.']);
            }
            if ($action === 'DOCTOR') {
                $doctor->update(['token' => $token, 'token_expires_at' => now()->addDays(6)]);
            } elseif (in_array($action, ['LINK', 'UNLINK'], true)) {
                $result = $gateway->linkDoctor($token, $doctor->doctor_code, $action === 'LINK');
                $this->orders->log($facility, null, $user, $action.'_DOCTOR', $result->status());
                if (! $result->ok() || ! is_string($result->json('success')) || blank($result->json('success'))) {
                    throw ValidationException::withMessages(['connection' => 'Cổng chưa xác nhận thay đổi liên kết bác sĩ.']);
                }
                $doctor->update(['token' => null, 'token_expires_at' => null, 'linked_at' => $action === 'LINK' ? now() : null]);
            }
        } catch (ConnectionException) {
            $this->orders->log($facility, null, $user, 'CONNECTION_TIMEOUT');
            throw ValidationException::withMessages(['connection' => 'Không nhận được phản hồi. Kiểm tra trên cổng trước khi thao tác lại.']);
        }

        return $this->respond(['ok' => true]);
    }

    public function mapDrug(Request $request, int $drug): JsonResponse
    {
        $facility = $request->user()->csytid;
        $row = DB::table('DMC_DUC_DUOC')->where('csytid', $facility)->where('id', $drug);
        abort_unless($row->exists(), 404);
        $row->update(['ma_thuoc_quoc_gia' => $request->validated('national_code')]);
        $this->orders->log($facility, null, $request->user()->id, 'MAP_DRUG');

        return $this->respond(['saved' => true]);
    }

    public function drugs(Request $request): JsonResponse
    {
        return $this->respond(DB::table('DMC_DUC_DUOC')->where('csytid', $request->user()->csytid)->orderBy('tenthuoc')
            ->get(['id', 'mathuoc', 'tenthuoc', 'ma_thuoc_quoc_gia']));
    }

    public function preview(Request $request, int $order): JsonResponse
    {
        return $this->respond($this->workflow->preview($request->user(), $order))
            ->header('Content-Disposition', 'attachment; filename="don-thuoc-'.$order.'.json"');
    }

    public function finalize(Request $request, int $order): JsonResponse
    {
        $this->workflow->finalize($request->user(), $order, $request->validated('signature'));

        return $this->respond(['ok' => true]);
    }

    public function queue(Request $request): JsonResponse
    {
        $accepted = [];
        $errors = [];
        foreach ($request->validated('ids') as $id) {
            try {
                $this->workflow->queue($request->user(), $id, $request->boolean('check'));
                $accepted[] = $id;
            } catch (ValidationException $error) {
                $errors[] = ['id' => $id, 'message' => $error->validator->errors()->first()];
            } catch (HttpExceptionInterface $error) {
                if (! in_array($error->getStatusCode(), [403, 404], true)) {
                    throw $error;
                }
                $errors[] = ['id' => $id, 'message' => 'Không có quyền hoặc không tìm thấy đơn.'];
            }
        }

        return $this->respond(compact('accepted', 'errors'));
    }

    public function change(Request $request, int $order): JsonResponse
    {
        $this->workflow->change($request->user(), $order, $request->validated('action'), $request->validated('reason'));

        return $this->respond(['ok' => true]);
    }

    public function logs(Request $request): JsonResponse
    {
        return $this->respond($this->logsQuery($request->user()->csytid)->paginate(50));
    }

    private function logsQuery(int $facility): Builder
    {
        return DB::table('national_prescription_logs')->where('csytid', $facility)->orderByDesc('id');
    }

    private function respond(mixed $data): JsonResponse
    {
        return response()->json($data)->header('Cache-Control', 'private, no-store');
    }
}
