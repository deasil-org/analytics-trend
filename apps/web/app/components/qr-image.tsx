// A QR code the API drew as SVG, shown as an <img> rather than inline SVG:
// password managers that scan the page for a QR code read images, and find
// nothing in inline SVG. A data: address, so nothing is fetched from
// elsewhere; the page's img-src allows data: (csp.server.ts).
export function QrImage({ svg, label }: { svg: string; label: string }) {
    return (
        <img
            className="auth-qr"
            src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
            alt={label}
            width={136}
            height={136}
        />
    );
}
