import { forwardRef, useEffect, useRef, type InputHTMLAttributes, type ReactNode } from 'react';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
    label?: ReactNode;
    indeterminate?: boolean;
}

const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
    ({ label, indeterminate = false, checked, className = '', id, ...props }, ref) => {
        const innerRef = useRef<HTMLInputElement | null>(null);

        useEffect(() => {
            if (innerRef.current) {
                innerRef.current.indeterminate = Boolean(indeterminate) && !checked;
            }
        }, [indeterminate, checked]);

        const setRefs = (node: HTMLInputElement | null) => {
            innerRef.current = node;
            if (typeof ref === 'function') {
                ref(node);
            } else if (ref) {
                ref.current = node;
            }
        };

        const isIndeterminate = Boolean(indeterminate) && !checked;

        return (
            <span className="inline-flex items-center gap-[6px] shrink-0 align-middle">
                <span className="relative inline-flex items-center justify-center w-[15px] h-[15px] shrink-0">
                    <input
                        id={id}
                        type="checkbox"
                        ref={setRefs}
                        checked={checked}
                        data-custom-checkbox="true"
                        aria-checked={isIndeterminate ? 'mixed' : Boolean(checked)}
                        className={`appearance-none w-[15px] h-[15px] m-0 bg-input-bg border border-input-border cursor-pointer align-middle checked:bg-theme-brand checked:border-theme-brand indeterminate:bg-theme-brand indeterminate:border-theme-brand disabled:opacity-50 disabled:cursor-not-allowed peer transition-colors rounded-[2px] ${className}`}
                        {...props}
                    />
                    <svg
                        className="absolute w-[10px] h-[10px] pointer-events-none opacity-0 peer-checked:opacity-100 peer-indeterminate:opacity-0 text-white"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span
                        aria-hidden="true"
                        className="absolute w-[7px] h-[7px] bg-white pointer-events-none opacity-0 peer-indeterminate:opacity-100 rounded-[1px]"
                    />
                </span>
                {label &&
                    (id ? (
                        <label
                            className="text-[11px] text-text-main cursor-pointer select-none"
                            htmlFor={id}
                        >
                            {label}
                        </label>
                    ) : (
                        <span className="text-[11px] text-text-main select-none">{label}</span>
                    ))}
            </span>
        );
    }
);

Checkbox.displayName = 'Checkbox';
export default Checkbox;