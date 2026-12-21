"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { activeStage, isUnder, RESOURCES, STAGES } from "@/lib/workflow";

export default function Nav() {
  const path = usePathname() ?? "/";
  const stage = activeStage(path);
  const inResources = RESOURCES.some(link => isUnder(path, link.href));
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
        <details className="workflow-tools" key={path}>
          <summary className={inResources ? "tab active" : "tab"}>More</summary>
          <div className="workflow-menu">
            <span className="workflow-menu-title">Resources and settings</span>
            {RESOURCES.filter(link => link.href !== "/account").map(link => link.href.endsWith(".html")
              ? <a key={link.href} href={link.href}>{link.label}</a>
              : <Link key={link.href} href={link.href} aria-current={isUnder(path, link.href) ? "page" : undefined}>{link.label}</Link>)}
          </div>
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
