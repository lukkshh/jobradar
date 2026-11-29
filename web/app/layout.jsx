import "./globals.css";

export const metadata = {
  title: "JobRadar — Find your next job",
  description: "Search locally collected vacancies from Georgian job sources.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
