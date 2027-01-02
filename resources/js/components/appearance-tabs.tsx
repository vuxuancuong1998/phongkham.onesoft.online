import { Monitor, Moon, Sun } from 'lucide-react';
import type { Appearance } from '@/hooks/use-appearance';
import { useAppearance } from '@/hooks/use-appearance';

const modes = [
    { value: 'light', icon: Sun, label: 'Sáng', detail: 'Dùng nền sáng.' },
    { value: 'dark', icon: Moon, label: 'Tối', detail: 'Dùng nền tối.' },
    {
        value: 'system',
        icon: Monitor,
        label: 'Theo thiết bị',
        detail: 'Đổi theo cài đặt hệ điều hành.',
    },
] satisfies {
    value: Appearance;
    icon: typeof Sun;
    label: string;
    detail: string;
}[];

export default function AppearanceTabs() {
    const { appearance, updateAppearance } = useAppearance();

    return (
        <fieldset className="his-settings-modes">
            <legend className="sr-only">Chế độ hiển thị</legend>
            {modes.map(({ value, icon: Icon, label, detail }) => (
                <label key={value} className="his-settings-mode">
                    <input
                        type="radio"
                        name="settings-appearance"
                        value={value}
                        checked={appearance === value}
                        onChange={() => updateAppearance(value)}
                    />
                    <Icon size={20} aria-hidden="true" />
                    <span>
                        <strong>{label}</strong>
                        <small>{detail}</small>
                    </span>
                </label>
            ))}
        </fieldset>
    );
}
