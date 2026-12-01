// Every address no other route answers. Thrown, so the response is a real
// 404 rather than a page that says "not found" with a 200, and the root
// ErrorBoundary draws it.
export function loader(): never {
    throw new Response("Not found", { status: 404 });
}

export default function NotFound() {
    return null;
}
