<?php

namespace App\Http\Requests;

use App\Policies\NationalPrescriptionPolicy;
use Illuminate\Foundation\Http\FormRequest;

class NationalPrescriptionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() && app(NationalPrescriptionPolicy::class)->useModule($this->user());
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return match ($this->route()->getActionMethod()) {
            'saveConfig' => [
                'facility_code' => ['required', 'alpha_dash:ascii', 'max:40'],
                'code_prefix' => ['required', 'regex:/^[a-z0-9]{5}$/iD'],
                'password' => ['nullable', 'string', 'max:500'],
                'lookup_app' => ['nullable', 'string', 'max:120', 'regex:/^[A-Za-z0-9_.@-]+$/D'],
                'lookup_key' => ['nullable', 'string', 'max:500', 'regex:/^[!-~]+$/D'],
                'treatment_code' => ['nullable', 'integer', 'between:1,65535'],
                'auto_send' => ['required', 'boolean'],
            ],
            'saveDoctor' => [
                'doctor_code' => ['required', 'alpha_dash:ascii', 'max:40'],
                'password' => ['nullable', 'string', 'max:500'],
            ],
            'mapDrug' => ['national_code' => ['nullable', 'alpha_dash:ascii', 'max:20']],
            'finalize' => ['ordinary' => ['accepted'], 'signature' => ['nullable', 'string', 'max:100000']],
            'queue' => ['ids' => ['required', 'array', 'min:1', 'max:50'], 'ids.*' => ['required', 'integer', 'min:1', 'distinct'],
                'check' => ['boolean']],
            'change' => ['action' => ['required', 'in:CANCEL,REPLACE'], 'reason' => ['required', 'string', 'max:500']],
            'connection' => ['action' => ['required', 'in:FACILITY,DOCTOR,LINK,UNLINK']],
            'index' => [
                'from' => ['nullable', 'date_format:Y-m-d'], 'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
                'status' => ['nullable', 'integer', 'between:0,7'], 'q' => ['nullable', 'string', 'max:64'], 'page' => ['nullable', 'integer', 'min:1'],
            ],
            default => [],
        };
    }
}
