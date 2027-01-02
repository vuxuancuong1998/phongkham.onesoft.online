export function hisClinicHeaders(
    clinic?: string | number,
): Record<string, string> {
    return clinic ? { 'X-CareOne-Clinic': String(clinic) } : {};
}

export async function hisRequest<T>(
    path: string,
    options: RequestInit = {},
): Promise<T> {
    const token = document.cookie
        .split('; ')
        .find((item) => item.startsWith('XSRF-TOKEN='));
    const response = await fetch(path, {
        ...options,
        cache: 'no-store',
        headers: {
            ...hisClinicHeaders(
                document.querySelector<HTMLElement>('[data-admin-clinic]')
                    ?.dataset.adminClinic,
            ),
            Accept: 'application/json',
            ...(options.body instanceof FormData
                ? {}
                : { 'Content-Type': 'application/json' }),
            ...(token
                ? {
                      'X-XSRF-TOKEN': decodeURIComponent(
                          token.slice('XSRF-TOKEN='.length),
                      ),
                  }
                : {}),
        },
    });
    if (response.ok) {
        return response.json();
    }
    if (response.status === 422) {
        const result: { errors?: Record<string, string[]> } =
            await response.json();
        throw new Error(
            Object.values(result.errors ?? {}).flat()[0] ??
                'Vui lòng kiểm tra dữ liệu đã nhập.',
        );
    }
    if ([401, 403, 419].includes(response.status)) {
        throw new Error(
            'Không thể thực hiện thao tác. Kiểm tra quyền truy cập hoặc đăng nhập lại.',
        );
    }
    if (response.status === 409) {
        throw new Error(
            'Phòng khám trong phiên đã thay đổi. Tải lại trang trước khi tiếp tục.',
        );
    }
    throw new Error('Không thể kết nối hoặc lưu dữ liệu. Vui lòng thử lại.');
}
