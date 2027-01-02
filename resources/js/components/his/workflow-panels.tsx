import { useId, useState } from 'react';
import type { ReactNode } from 'react';

type WorkflowPanel = {
    id: string;
    label: string;
    content: ReactNode;
};

export function WorkflowPanels({
    label,
    panels,
}: {
    label: string;
    panels: [WorkflowPanel, ...WorkflowPanel[]];
}) {
    const prefix = useId();
    const [active, setActive] = useState(panels[0].id);

    return (
        <div className="his-module-stack">
            <div className="his-workflow-nav" role="group" aria-label={label}>
                {panels.map(({ id, label: panelLabel }) => (
                    <button
                        key={id}
                        type="button"
                        aria-pressed={active === id}
                        aria-controls={`${prefix}-${id}`}
                        onClick={() => setActive(id)}
                    >
                        {panelLabel}
                    </button>
                ))}
            </div>
            {panels.map(({ id, label: panelLabel, content }) => (
                <section
                    key={id}
                    id={`${prefix}-${id}`}
                    aria-label={panelLabel}
                    hidden={active !== id}
                >
                    {content}
                </section>
            ))}
        </div>
    );
}
