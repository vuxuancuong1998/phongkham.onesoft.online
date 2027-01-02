export type ExamPatient = {
    id: number | null;
    examId?: number | null;
    code: string;
    name: string;
    birthDate: string;
    gender: string;
    address: string;
    guardian: string;
    phone: string;
    guardianPhone: string;
    weight: string;
};

export function emptyPatient(): ExamPatient {
    return {
        id: null,
        code: '',
        name: '',
        birthDate: '',
        gender: '',
        address: '',
        guardian: '',
        phone: '',
        guardianPhone: '',
        weight: '',
    };
}

export function vietnamToday(date = new Date()): string {
    return new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'Asia/Ho_Chi_Minh',
    }).format(date);
}

export function patientAge(
    birthDate: string,
    today = vietnamToday(),
): number | null {
    if (
        !/^\d{4}-\d{2}-\d{2}$/.test(birthDate) ||
        birthDate < '0001-01-01' ||
        birthDate > today
    ) {
        return null;
    }

    const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
    return years - (today.slice(5) < birthDate.slice(5) ? 1 : 0);
}

export function formatBirthDate(birthDate: string): string {
    return birthDate ? birthDate.split('-').reverse().join('/') : '—';
}
