<?php

use App\Http\Controllers\CauHinhThamSoController;
use App\Http\Controllers\Admin\ManagementController;
use App\Http\Controllers\ChiDinhKhamBenhController;
use App\Http\Controllers\DanhMucDichVuController;
use App\Http\Controllers\DonBanHangController;
use App\Http\Controllers\DuocController;
use App\Http\Controllers\EmailVerificationController;
use App\Http\Controllers\KhamBenhController;
use App\Http\Controllers\KhoDuocController;
use App\Http\Controllers\NationalPrescriptionController;
use App\Http\Controllers\ThanhToanController;
use App\Http\Controllers\XuTriKhamBenhController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::inertia('/', 'welcome')->name('home');
Route::inertia('/dieu-khoan-su-dung', 'welcome', ['terms' => true])->name('clinic.terms');
Route::inertia('/chinh-sach-bao-mat', 'welcome', ['policy' => 'privacy'])->name('clinic.privacy');
Route::inertia('/chinh-sach-thanh-toan', 'welcome', ['policy' => 'payment'])->name('clinic.payment');
Route::inertia('/chinh-sach-bao-hanh-bao-tri', 'welcome', ['policy' => 'maintenance'])->name('clinic.maintenance');
Route::inertia('/chinh-sach-giai-quyet-khieu-nai', 'welcome', ['policy' => 'complaints'])->name('clinic.complaints');
Route::inertia('/chinh-sach-gia-va-dich-vu', 'welcome', ['policy' => 'service'])->name('clinic.service');

Route::middleware('auth')->controller(EmailVerificationController::class)->group(function () {
    Route::get('email/verify', 'notice')->name('verification.notice');
    Route::post('email/verify', 'verify')->name('verification.verify');
    Route::post('email/verification-notification', 'send')->middleware('throttle:3,5')->name('verification.send');
});

Route::get('dashboard', function (Request $request) {
    if ($request->user()->can('access-his')) {
        return Inertia::render('his/workspace', ['section' => 'overview']);
    }

    return $request->user()->can('manage-careone') ? to_route('admin.index') : to_route('home');
})->middleware(['auth', 'verified'])->name('dashboard');

Route::prefix('admin')->name('admin.')->middleware(['auth', 'verified', 'can:manage-careone'])
    ->controller(ManagementController::class)->group(function () {
        Route::get('accounts/{account}', 'account')->whereNumber('account')->name('accounts.show');
        Route::patch('accounts/{account}/lock', 'lock')->whereNumber('account')->name('accounts.lock');
        Route::post('accounts/{account}/reset-password', 'resetPassword')
            ->whereNumber('account')->middleware('throttle:6,1')->name('accounts.reset');
        Route::get('clinics/{clinic}', 'clinic')->whereNumber('clinic')->name('clinics.show');
        Route::post('clinics/{clinic}/enter', 'enter')->whereNumber('clinic')->name('clinics.enter');
        Route::delete('clinic-context', 'leave')->name('clinics.leave');
        Route::get('{section?}', 'index')->whereIn('section', ['accounts', 'clinics', 'patients'])->name('index');
    });

Route::middleware(['auth', 'verified', 'can:access-his'])->group(function () {
    foreach (['kham-benh', 'ke-don', 'ton-kho', 'nhap-kho', 'don-ban-hang', 'import-ton-kho', 'danh-muc-thuoc', 'cau-hinh-tham-so', 'thanh-toan'] as $section) {
        Route::inertia("his/{$section}", 'his/workspace', ['section' => $section])->name("his.{$section}");
    }

    Route::prefix('his/don-ban-hang')->name('his.sales.')->controller(DonBanHangController::class)->group(function () {
        Route::get('thuoc', 'products')->name('products');
        Route::get('hoa-don', 'index')->name('index');
        Route::post('hoa-don', 'store')->name('store');
        Route::patch('hoa-don/{id}/huy', 'cancel')->whereNumber('id')->name('cancel');
        Route::get('hoa-don/{id}/in', 'print')->whereNumber('id')->name('print');
    });

    Route::prefix('his/cau-hinh-tham-so/tham-so')->name('his.parameters.')->controller(CauHinhThamSoController::class)->group(function () {
        Route::get('/', 'index')->name('index');
        Route::post('/', 'store')->name('store');
        Route::patch('{id}', 'update')->whereNumber('id')->name('update');
    });

    Route::inertia('his/lien-thong-don-thuoc', 'his/workspace', ['section' => 'lien-thong-don-thuoc'])->name('his.lien-thong-don-thuoc');

    Route::prefix('his/lien-thong-don-thuoc')->name('his.national.')->controller(NationalPrescriptionController::class)->group(function () {
        Route::get('don', 'index')->name('index');
        Route::get('don/{order}', 'show')->whereNumber('order')->name('show');
        Route::get('don/{order}/ban-ky', 'preview')->whereNumber('order')->name('preview');
        Route::post('don/{order}/hoan-tat', 'finalize')->whereNumber('order')->name('finalize');
        Route::post('don/{order}/yeu-cau', 'change')->whereNumber('order')->name('change');
        Route::post('hang-doi', 'queue')->name('queue');
        Route::get('cau-hinh', 'configuration')->name('configuration');
        Route::put('cau-hinh', 'saveConfig')->name('save-config');
        Route::put('bac-si', 'saveDoctor')->name('save-doctor');
        Route::post('xac-thuc', 'connection')->middleware('throttle:6,1')->name('connection');
        Route::get('thuoc', 'drugs')->name('drugs');
        Route::patch('thuoc/{drug}', 'mapDrug')->whereNumber('drug')->name('map-drug');
        Route::get('nhat-ky', 'logs')->name('logs');
    });

    Route::get('his/danh-muc-dich-vu', [DanhMucDichVuController::class, 'index'])->name('his.danh-muc-dich-vu');

    Route::prefix('his/cau-hinh-danh-muc')->controller(DanhMucDichVuController::class)->group(function () {
        Route::get('/', 'index')->name('his.cau-hinh-danh-muc');
        Route::post('nhom', 'saveGroup')->name('his.catalog.group.store');
        Route::patch('nhom/{id}', 'saveGroup')->whereNumber('id')->name('his.catalog.group.update');
        Route::post('dich-vu', 'saveService')->name('his.catalog.service.store');
        Route::patch('dich-vu/{id}', 'saveService')->whereNumber('id')->name('his.catalog.service.update');
    });

    Route::prefix('his/duoc')->name('his.duoc.')->group(function () {
        Route::get('danh-muc', [DuocController::class, 'index'])->name('catalog.index');
        Route::post('danh-muc', [DuocController::class, 'store'])->name('catalog.store');
        Route::patch('danh-muc/{id}', [DuocController::class, 'update'])->whereNumber('id')->name('catalog.update');
        Route::delete('danh-muc', [DuocController::class, 'destroy'])->name('catalog.destroy');
        Route::get('thuoc-nhap-kho', [DuocController::class, 'lietKeNhapKho'])->name('receipt.drugs');
        Route::post('doc-tep-nhap-kho', [DuocController::class, 'docTepNhapKho'])->name('receipt.import');
        Route::post('phieu-nhap', [KhoDuocController::class, 'store'])->name('receipt.store');
        Route::get('ton-kho', [KhoDuocController::class, 'index'])->name('stock.index');
        Route::patch('ton-kho/{id}', [KhoDuocController::class, 'update'])->whereNumber('id')->name('stock.update');
        Route::patch('ton-kho/{id}/trang-thai', [KhoDuocController::class, 'trangThai'])->whereNumber('id')->name('stock.status');
    });

    Route::prefix('his/thanh-toan')->name('his.billing.')->controller(ThanhToanController::class)->group(function () {
        Route::get('luot-kham', 'index')->name('index');
        Route::get('luot-kham/{exam}', 'show')->name('show');
        Route::post('luot-kham/{exam}/phieu', 'store')->name('store');
        Route::patch('luot-kham/{exam}/phieu/{receipt}/duyet', 'approve')->whereNumber('receipt')->name('approve');
        Route::patch('luot-kham/{exam}/phieu/{receipt}/huy', 'cancel')->whereNumber('receipt')->name('cancel');
        Route::get('luot-kham/{exam}/phieu/{receipt}/in', 'printReceipt')->whereNumber('receipt')->name('print');
    });

    Route::prefix('his/kham-benh')->controller(KhamBenhController::class)->group(function () {
        Route::get('cong-kham', 'examFees')->name('his.exam.fees');
        Route::get('benh-nhan', 'listPatients')->name('his.exam.patient-list');
        Route::get('benh-nhan/{patient}/ho-so-kham', 'loadPatient')->name('his.exam.patient-record');
        Route::post('benh-nhan/{patient}/luot-kham', 'newVisit')->name('his.exam.new-visit');
        Route::get('benh-nhan/{patient}/lich-su/{exam}', 'historyDetail')->name('his.exam.patient-history-detail');
        Route::get('benh-nhan/{patient}/lich-su', 'patientHistory')->name('his.exam.patient-history');
        Route::post('tim-benh-nhan', 'searchPatients')->name('his.exam.patients');
        Route::get('icd', 'searchIcd')->name('his.exam.icd');
        Route::post('luot-kham', 'start')->name('his.exam.start');
        Route::get('luot-kham/{exam}/ho-so', 'activeRecord')->name('his.exam.active-record');
        Route::patch('luot-kham/{exam}', 'update')->name('his.exam.update');
    });

    Route::prefix('his/kham-benh/luot-kham/{exam}/xu-tri')->name('his.exam.disposition.')->controller(XuTriKhamBenhController::class)->group(function () {
        Route::get('/', 'show')->name('show');
        Route::patch('/', 'update')->name('update');
        Route::patch('mo-lai', 'reopen')->name('reopen');
        Route::get('in-hen-kham', 'print')->name('print');
    });

    Route::prefix('his/kham-benh/luot-kham/{exam}')->controller(ChiDinhKhamBenhController::class)->group(function () {
        Route::get('chi-dinh', 'show')->name('his.exam.orders.show');
        Route::post('chi-dinh/{type}', 'store')->whereIn('type', ['dich_vu', 'thuoc'])->name('his.exam.orders.store');
        Route::get('chi-dinh/{type}/{order}/in', 'printOrder')->whereIn('type', ['dich_vu', 'thuoc'])->whereNumber('order')->name('his.exam.orders.print');
        Route::patch('chi-dinh/{type}/{order}', 'update')->whereIn('type', ['dich_vu', 'thuoc'])->whereNumber('order')->name('his.exam.orders.update');
        Route::post('mau-chi-dinh/{type}', 'template')->whereIn('type', ['dich_vu', 'thuoc'])->name('his.exam.orders.template');
    });
});

require __DIR__.'/settings.php';
