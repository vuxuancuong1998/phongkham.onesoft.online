<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const COLUMNS = [
        'request_key' => 'khoa_yeucau',
        'symptoms' => 'trieuchung',
        'disease_stage' => 'giaidoanbenh',
        'illness_history' => 'quatrinhbenhly',
        'personal_history' => 'tiensubanthan',
        'family_history' => 'tiensugiadinh',
        'pulse' => 'mach',
        'temperature' => 'nhietdo',
        'systolic' => 'huyetap_tamthu',
        'diastolic' => 'huyetap_tamtruong',
        'respiratory_rate' => 'nhiptho',
        'weight' => 'cannang',
        'height' => 'chieucao',
        'general_exam' => 'khamtoanthan',
        'system_exam' => 'khambophan',
        'initial_diagnosis' => 'chandoanbandau',
        'primary_icd_id' => 'icd_chinh_id',
        'secondary_diagnoses' => 'chandoan_kemtheo',
        'diagnosis_note' => 'ghichu_chandoan',
        'notes' => 'ghichu',
        'test_results' => 'ketqua_canlamsang',
        'management_plan' => 'huongxuly',
        'created_at' => 'ngaytao',
        'updated_at' => 'ngaycapnhat',
    ];

    public function up(): void
    {
        Schema::create('trangthai', function (Blueprint $table) {
            $table->id();
            $table->string('ma_trangthai', 30)->unique();
            $table->string('ten_trangthai', 60);
        });

        DB::table('trangthai')->insert([
            ['id' => 1, 'ma_trangthai' => 'cho_kham', 'ten_trangthai' => 'Chờ khám'],
            ['id' => 2, 'ma_trangthai' => 'dang_kham', 'ten_trangthai' => 'Đang khám'],
            ['id' => 3, 'ma_trangthai' => 'da_kham', 'ten_trangthai' => 'Đã khám'],
            ['id' => 4, 'ma_trangthai' => 'da_huy', 'ten_trangthai' => 'Đã hủy'],
        ]);

        $this->renameColumns(self::COLUMNS);

        Schema::table('khambenh', function (Blueprint $table) {
            $table->foreignId('trangthai_id')->default(1)->constrained('trangthai')->restrictOnDelete();
            $table->index(['thoidiemkham', 'benhnhan_id']);
        });

        $clinical = array_slice(array_values(self::COLUMNS), 1, -2);
        DB::table('khambenh')
            ->where(function ($query) use ($clinical) {
                foreach ([...$clinical, 'spo2'] as $column) {
                    $query->orWhereNotNull($column);
                }
            })
            ->update(['trangthai_id' => 2]);
    }

    public function down(): void
    {
        Schema::table('khambenh', function (Blueprint $table) {
            $table->dropConstrainedForeignId('trangthai_id');
            $table->dropIndex(['thoidiemkham', 'benhnhan_id']);
        });

        $this->renameColumns(array_flip(self::COLUMNS));
        Schema::dropIfExists('trangthai');
    }

    /** @param array<string, string> $columns */
    private function renameColumns(array $columns): void
    {
        Schema::table('khambenh', function (Blueprint $table) use ($columns) {
            foreach ($columns as $from => $to) {
                $table->renameColumn($from, $to);
            }
        });
    }
};
