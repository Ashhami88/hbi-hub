import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Splash } from "@/components/Splash";
import { AppHeader } from "@/components/AppHeader";
import { bootScript, SPLASH_KEY, THEME_KEY } from "@/lib/boot-script";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

afterEach(cleanup);

describe("splash and header", () => {
  test("splash shows the logo, the app name and the tagline", () => {
    render(<Splash />);
    const splash = screen.getByTestId("splash");
    expect(splash.textContent).toContain("HBI Hub");
    expect(splash.textContent).toContain("BY HBI PROPERTY MANAGEMENT");
  });

  test('header shows the logo, "HBI PROPERTY MANAGEMENT" and the side name', () => {
    render(<AppHeader title="Owner" />);
    expect(screen.getByText("HBI PROPERTY MANAGEMENT")).toBeDefined();
    expect(screen.getByText("Owner")).toBeDefined();
    expect(screen.getByRole("img", { name: "HBI logo" })).toBeDefined();
  });
});

describe("boot script", () => {
  const root = document.documentElement;
  const runBoot = () => new Function(bootScript)();

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    root.removeAttribute("data-theme");
    root.removeAttribute("data-splash-seen");
  });

  test("starts in dark mode and remembers light mode", () => {
    runBoot();
    expect(root.dataset.theme).toBe("dark");
    localStorage.setItem(THEME_KEY, "light");
    runBoot();
    expect(root.dataset.theme).toBe("light");
  });

  test("splash shows on a fresh launch only, not on later screens", () => {
    runBoot();
    expect(root.hasAttribute("data-splash-seen")).toBe(false);
    expect(sessionStorage.getItem(SPLASH_KEY)).toBe("1");
    runBoot(); // a reload or another screen in the same session
    expect(root.hasAttribute("data-splash-seen")).toBe(true);
  });
});

describe("theme toggle", () => {
  test("switches mode and saves the choice", async () => {
    document.documentElement.dataset.theme = "dark";
    render(<AppHeader title="HBI Hub" />);
    await userEvent.click(screen.getByRole("button", { name: /mode/i }));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
  });
});
