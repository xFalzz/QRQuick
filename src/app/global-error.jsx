"use client";

export default function GlobalError({ error, reset }) {
    return (
        <html lang="en">
            <body
                style={{
                    margin: 0,
                    minHeight: "100dvh",
                    display: "grid",
                    placeItems: "center",
                    padding: "1.5rem",
                    fontFamily: "system-ui, -apple-system, sans-serif",
                    background: "#F7F6F2",
                    color: "#141413",
                }}
            >
                <main
                    style={{
                        maxWidth: "28rem",
                        width: "100%",
                        background: "#FFFFFF",
                        border: "1px solid #DDD9CE",
                        borderRadius: "1rem",
                        padding: "2rem",
                        textAlign: "center",
                    }}
                >
                    <p style={{ margin: 0, fontSize: "0.75rem", fontWeight: 700, color: "#B91C1C", fontFamily: "monospace" }}>
                        QRQUICK RECOVERY
                    </p>
                    <h1 style={{ margin: "0.5rem 0 0.75rem", fontSize: "1.5rem" }}>Something went wrong</h1>
                    <p style={{ margin: "0 0 1.25rem", fontSize: "0.9375rem", color: "#52524C", lineHeight: 1.6 }}>
                        An unexpected runtime error occurred. Your saved links remain safe in PostgreSQL.
                    </p>
                    {error?.digest ? (
                        <p style={{ margin: "0 0 1.25rem", fontSize: "0.75rem", fontFamily: "monospace", color: "#76736B" }}>
                            Ref: {error.digest}
                        </p>
                    ) : null}
                    <button
                        type="button"
                        onClick={() => reset()}
                        style={{
                            minHeight: "44px",
                            width: "100%",
                            border: 0,
                            borderRadius: "0.5rem",
                            background: "#1D4ED8",
                            color: "#FFFFFF",
                            fontWeight: 600,
                            fontSize: "0.9375rem",
                            cursor: "pointer",
                        }}
                    >
                        Reload QRQuick
                    </button>
                </main>
            </body>
        </html>
    );
}
