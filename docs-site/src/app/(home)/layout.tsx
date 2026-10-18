import "./home.css";

/** The home page has its own bar and footer; /docs keeps the Fumadocs layout. */
export default function Layout({ children }: LayoutProps<"/">) {
  return <div className="fc">{children}</div>;
}
