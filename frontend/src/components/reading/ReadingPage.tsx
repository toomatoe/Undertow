import type { ReactNode } from "react";
import styles from "./ReadingPage.module.css";

type Section = {
  id: string;
  title: string;
  content: ReactNode;
};

type Props = {
  title: string;
  category: string;
  intro?: ReactNode;
  notice?: ReactNode;
  sections: Section[];
};

export default function ReadingPage({ title, category, intro, notice, sections }: Props) {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <span className={styles.category}>{category}</span>
        <h1>{title}</h1>
        {intro && <div className={styles.intro}>{intro}</div>}
      </header>
      {notice && <div className={styles.notice}>{notice}</div>}
      <div className={styles.layout}>
        <nav className={styles.contents} aria-label="On this page">
          <h2>On this page</h2>
          <ol>
            {sections.map(({ id, title }) => (
              <li key={id}><a href={`#${id}`}>{title}</a></li>
            ))}
          </ol>
        </nav>
        <article className={styles.article}>
          {sections.map(({ id, title, content }) => (
            <section key={id} aria-labelledby={id}>
              <h2 id={id}>{title}</h2>
              {content}
            </section>
          ))}
        </article>
      </div>
    </main>
  );
}
