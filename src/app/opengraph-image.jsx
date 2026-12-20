import { ImageResponse } from "next/og";

export const alt = "QRQuick | Optical Print Proof QR Code Studio, Smart Short Links & QRQuick AI";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
    return new ImageResponse(
        (
            <div
                style={{
                    width: "100%",
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    backgroundColor: "#F7F6F2",
                    padding: "56px 64px",
                    fontFamily: "sans-serif",
                    color: "#141413",
                    border: "16px solid #FFFFFF",
                }}
            >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
                        <div
                            style={{
                                width: "56px",
                                height: "56px",
                                borderRadius: "14px",
                                backgroundColor: "#1D4ED8",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                color: "#FFFFFF",
                                fontSize: "28px",
                                fontWeight: 800,
                            }}
                        >
                            QR
                        </div>
                        <div style={{ fontSize: "38px", fontWeight: 800, letterSpacing: "-0.03em" }}>
                            QRQuick
                        </div>
                    </div>
                    <div
                        style={{
                            borderRadius: "999px",
                            border: "2px solid #DDD9CE",
                            backgroundColor: "#FFFFFF",
                            padding: "10px 22px",
                            fontSize: "20px",
                            fontWeight: 600,
                            color: "#1D4ED8",
                        }}
                    >
                        Optical Print Proof Platform
                    </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "940px" }}>
                    <div style={{ fontSize: "64px", fontWeight: 800, lineHeight: 1.08, letterSpacing: "-0.03em" }}>
                        Precision QR codes and smart links built to last.
                    </div>
                    <div style={{ fontSize: "28px", lineHeight: 1.4, color: "#52524C" }}>
                        Print-ready 2048px PNG, SVG & PDF · Smart URL Shortener · Bulk CSV · QRIS CRC-16 · QRQuick AI Studio
                    </div>
                </div>

                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        borderTop: "2px solid #DDD9CE",
                        paddingTop: "22px",
                        fontSize: "22px",
                        color: "#52524C",
                    }}
                >
                    <div style={{ fontWeight: 700, color: "#141413" }}>qrquicks.vercel.app</div>
                    <div style={{ color: "#047857", fontWeight: 700 }}>Static Forever · Dynamic Trackable · Free & Ad-Free</div>
                </div>
            </div>
        ),
        { ...size },
    );
}
