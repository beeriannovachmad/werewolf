import "./globals.css";
export const metadata = { title: "Werewolf Night", description: "Werewolf multiplayer untuk teman-teman" };
export const viewport = { width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="id"><body><main>{children}</main></body></html>);
}
