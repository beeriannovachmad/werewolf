import "@fontsource/cinzel/600.css";
import "@fontsource/cinzel/700.css";
import "@fontsource/crimson-pro/400.css";
import "@fontsource/crimson-pro/400-italic.css";
import "@fontsource/crimson-pro/600.css";
import "./globals.css";
import MuteBtn from "@/components/MuteBtn";
import { Overlay } from "@/components/Particles";
export const metadata = { title: "Werewolf Night", description: "Werewolf multiplayer untuk teman-teman" };
export const viewport = { width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="id"><body><main>{children}</main><MuteBtn /><Overlay /></body></html>);
}
