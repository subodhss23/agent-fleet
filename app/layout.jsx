import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';
import './globals.css';

export const metadata = {
  title: 'Agent Fleet — mission control for autonomous agents',
  description: 'Build, run and govern AI agents. Learn the loop in Flight School, compile prompts in the Studio, watch the fleet on live radar.',
  metadataBase: new URL('http://localhost:3102'),
  openGraph: {
    title: 'Agent Fleet',
    description: 'Mission control for autonomous agents.',
    type: 'website'
  }
};

const themeScript = `
(function(){try{
  var t = localStorage.getItem('af.theme');
  if (!t) t = 'dark';
  document.documentElement.setAttribute('data-theme', t);
}catch(e){document.documentElement.setAttribute('data-theme','dark');}})();
`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
