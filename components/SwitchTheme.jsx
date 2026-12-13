"use client";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { MoonIcon, SunIcon } from "@radix-ui/react-icons";
import { Button } from "./ui/button";

const SwitchTheme = ({ customClass = "", inSheet = false }) => {
  const [mounted, setMounted] = useState(false);
  const { theme, setTheme } = useTheme();

  useEffect(() => setMounted(true));

  if (!mounted) {
    return null;
  }

  const handleSwitchTheme = () => {
    if (theme === "dark") {
      setTheme("light");
    } else {
      setTheme("dark");
    }
  };
  return (
    <div>
      {!inSheet ? (
        <div className="flex items-center justify-center">
          <Button
            variant="outline"
            className={`${customClass} bg-custom-text dark:bg-custom-background border border-custom-border text-zinc-100` }
            onClick={handleSwitchTheme}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          >
            {theme === "dark" ? (
              <SunIcon className=" w-4 sm:w-3 " />
            ) : (
              <MoonIcon className=" w-4 sm:w-3 " />
            )}
          </Button>
        </div>
      ) : (
        <div className="flex items-center justify-center">
          <button
            type="button"
            className={
              "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-black dark:text-white text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 " +
              customClass
            }
            onClick={handleSwitchTheme}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          >
            {theme === "dark" ? (
              <SunIcon className=" w-4 h-4 sm:w-5 sm:h-5 " />
            ) : (
              <MoonIcon className=" w-4 h-4 sm:w-5 sm:h-5 " />
            )}
          </button>
        </div>
      )}
    </div>
  );
};

export default SwitchTheme;
