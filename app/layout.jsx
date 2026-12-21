import "./globals.css";

export const metadata = {
  title: "Handoff — transfer Vercel projects with a claim link",
  description:
    "Connect your Vercel account, pick a project, and generate a claim link your client can open to take ownership.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}