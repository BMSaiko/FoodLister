'use client';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="pt" data-theme="dark">
      <body
        style={{
          margin: 0,
          fontFamily: 'system-ui, -apple-system, sans-serif',
          background: '#050505',
          color: '#f5f5f5',
        }}
      >
        <main
          style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: '24px',
          }}
        >
          <h1 style={{ fontSize: '1.5rem', fontWeight: 600, margin: '0 0 8px' }}>
            Algo correu mal
          </h1>
          <p
            style={{
              fontSize: '0.875rem',
              color: '#9ca3af',
              margin: '0 0 24px',
              maxWidth: '320px',
              lineHeight: 1.5,
            }}
          >
            Ocorreu um erro inesperado na aplicação. Tenta de novo ou volta ao início.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: '44px',
              padding: '0 20px',
              borderRadius: '12px',
              border: 'none',
              background: '#f59e0b',
              color: '#050505',
              fontSize: '0.875rem',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Tentar de novo
          </button>
        </main>
      </body>
    </html>
  );
}