"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { activeStage, isUnder, isMoreResource, MORE_RESOURCES, STAGES } from "@/lib/workflow";

export default function Nav() {
  const path = usePathname() ?? "/";
  const stage = activeStage(path);
  const inResources = isMoreResource(path);
  const toolsRef = useRef<HTMLDetailsElement>(null);
  const triggerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const dismissOutside = (event: PointerEvent) => {
      const menu = toolsRef.current;
      if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
    };
    const dismissWithEscape = (event: KeyboardEvent) => {
      const menu = toolsRef.current;
      if (event.key !== "Escape" || !menu?.open) return;
      menu.open = false;
      triggerRef.current?.focus();
      event.preventDefault();
    };
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissWithEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissWithEscape);
    };
  }, []);

  return (
    <>
      <header className="nav workflow-nav">
        <Link href="/" className="brand" aria-current={path === "/" ? "page" : undefined}>
          Under<span>tow</span>
        </Link>
        <nav aria-label="Research workflow" className="workflow-primary">
          {STAGES.map(item => (
            <Link key={item.id} href={item.href} className={stage?.id === item.id ? "tab active" : "tab"}
              aria-current={path === item.href ? "page" : stage?.id === item.id ? "location" : undefined}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="workflow-utilities">
          <details ref={toolsRef} className="workflow-tools" key={path}>
            <summary ref={triggerRef} className={inResources ? "tab active" : "tab"}>
              <span>More</span>
              <svg className="workflow-chevron" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
                <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </summary>
            <nav className="workflow-menu" aria-label="Resources and settings">
              <span className="workflow-menu-title">Resources and settings</span>
              {MORE_RESOURCES.map(link => link.href.endsWith(".html")
                ? <a key={link.href} href={link.href}>{link.label}</a>
                : <Link key={link.href} href={link.href} aria-current={isUnder(path, link.href) ? "page" : undefined}
                    onClick={() => { if (toolsRef.current) toolsRef.current.open = false; }}>{link.label}</Link>)}
            </nav>
          </details>
          <Link href="/account" className="workflow-account" aria-current={path === "/account" ? "page" : undefined}>Account</Link>
        </div>
      </header>
      {stage && stage.links.length > 1 && (
        <nav aria-label={stage.label + " tools"} className="workflow-secondary">
          {stage.links.map(link => {
            const current = isUnder(path, link.href) || (link.href === "/news" && isUnder(path, "/ticker"));
            return <Link key={link.href} href={link.href} aria-current={current ? "location" : undefined}
              className={current ? "stage-link active" : "stage-link"}>{link.label}</Link>;
          })}
        </nav>
      )}
    </>
  );
}
