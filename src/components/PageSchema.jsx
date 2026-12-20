import { buildPageGraph } from "@/lib/seo";

export default function PageSchema({ name, description, path, breadcrumbs = [] }) {
    const graph = buildPageGraph({ name, description, path, breadcrumbs });
    const safeJson = JSON.stringify(graph).replace(/</g, "\\u003c");

    return (
        <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: safeJson }}
        />
    );
}
