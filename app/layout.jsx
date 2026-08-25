import './globals.css';

export const metadata = {
  title: 'Agent Fleet — Agent Observability',
  description: 'Composable agent factory + fleet observability console'
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
