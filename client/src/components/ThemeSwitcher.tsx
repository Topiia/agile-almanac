import { Sun, Moon, Rocket, Gem } from "lucide-react"
import { useEffect, useState } from "react"
import { Button } from "./ui/button"
import { cn } from "../lib/utils"

type Theme = "light" | "noir" | "space" | "crimson"

export function ThemeSwitcher() {
    const [theme, setTheme] = useState<Theme>("light")

    useEffect(() => {
        const savedTheme = localStorage.getItem("theme") as Theme
        // Fallback or default
        if (savedTheme && ["light", "noir", "space", "crimson"].includes(savedTheme)) {
            setTheme(savedTheme)
            applyTheme(savedTheme)
        } else {
            // Default to noir (premium) if prefers-color-scheme is dark, else light
            const defaultTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "noir" : "light"
            setTheme(defaultTheme)
            applyTheme(defaultTheme)
        }
    }, [])

    const applyTheme = (newTheme: Theme) => {
        const root = window.document.documentElement
        root.classList.remove("light", "dark", "noir", "space", "crimson", "premium")
        root.classList.add(newTheme)
        localStorage.setItem("theme", newTheme)
    }

    const handleThemeChange = (newTheme: Theme) => {
        setTheme(newTheme)
        applyTheme(newTheme)
    }

    return (
        <div className="flex items-center gap-1 p-1 bg-secondary/30 backdrop-blur-md rounded-full border border-border/40 shadow-sm">
            <Button
                variant={theme === "light" ? "secondary" : "ghost"}
                size="icon"
                className={cn("h-7 w-7 rounded-full transition-all", theme === "light" && "bg-white text-yellow-500 shadow-sm")}
                onClick={() => handleThemeChange("light")}
                title="Aurora (Light)"
            >
                <Sun className="h-4 w-4" />
            </Button>
            <Button
                variant={theme === "noir" ? "secondary" : "ghost"}
                size="icon"
                className={cn("h-7 w-7 rounded-full transition-all", theme === "noir" && "bg-zinc-800 text-white shadow-sm")}
                onClick={() => handleThemeChange("noir")}
                title="Noir Velvet"
            >
                <Moon className="h-4 w-4" />
            </Button>
            <Button
                variant={theme === "space" ? "secondary" : "ghost"}
                size="icon"
                className={cn("h-7 w-7 rounded-full transition-all", theme === "space" && "bg-blue-900 text-blue-200 shadow-sm")}
                onClick={() => handleThemeChange("space")}
                title="Deep Space"
            >
                <Rocket className="h-4 w-4" />
            </Button>
            <Button
                variant={theme === "crimson" ? "secondary" : "ghost"}
                size="icon"
                className={cn("h-7 w-7 rounded-full transition-all", theme === "crimson" && "bg-purple-900 text-rose-200 shadow-sm")}
                onClick={() => handleThemeChange("crimson")}
                title="Crimson Night"
            >
                <Gem className="h-4 w-4" />
            </Button>
        </div>
    )
}
