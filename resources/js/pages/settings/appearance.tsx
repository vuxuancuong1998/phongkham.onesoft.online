import { Head } from '@inertiajs/react';
import AppearanceTabs from '@/components/appearance-tabs';
import Heading from '@/components/heading';

export default function Appearance() {
    return (
        <>
            <Head title="Giao diện" />

            <section className="his-settings-panel">
                <Heading
                    variant="small"
                    title="Chế độ hiển thị"
                    description="Chọn giao diện sáng, tối hoặc theo cài đặt thiết bị."
                />
                <AppearanceTabs />
            </section>
        </>
    );
}

