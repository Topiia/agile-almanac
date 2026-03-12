import * as React from "react"
import { cn } from "../../lib/utils"

export interface InputProps
    extends React.InputHTMLAttributes<HTMLInputElement> {
    label?: string
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
    ({ className, type, label, placeholder, value, ...props }, ref) => {
        // We need to know if the input has a value to float the label properly
        // For controlled components, we check `value`. For uncontrolled, proper use requires `placeholder` mostly, 
        // but this simple version uses :placeholder-shown checking in CSS mostly, 
        // or relies on the user providing a value prop if controlled.
        return (
            <div className="relative group">
                <input
                    type={type}
                    className={cn(
                        "flex h-12 w-full rounded-xl px-4 pt-4 pb-1 text-sm text-foreground placeholder:text-transparent",
                        "glass-input shadow-sm",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
                        className
                    )}
                    placeholder={placeholder || label || "..."}
                    ref={ref}
                    value={value}
                    {...props}
                />
                {label && (
                    <label
                        className={cn(
                            "absolute left-4 top-1 text-[10px] uppercase tracking-wider font-semibold pointer-events-none transition-all duration-300",
                            // Default state (floating/small)
                            "text-muted-foreground/80",
                            // Focus state
                            "group-focus-within:text-accent group-focus-within:top-1 group-focus-within:text-[10px]",
                            // Placeholder shown (resting state for empty input) -> Move down and grow
                            "peer-placeholder-shown:top-3.5 peer-placeholder-shown:text-sm peer-placeholder-shown:normal-case peer-placeholder-shown:text-muted-foreground"
                        )}
                    >
                        {label}
                    </label>
                )}
            </div>
        )
    }
)
Input.displayName = "Input"

export { Input }
