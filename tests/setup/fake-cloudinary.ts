// In-memory stand-in for api.cloudinary.com. Tests seed and list assets through /assets.
type Asset = { public_id: string; created_at?: string; undeletable?: boolean };

const assets = new Map<string, Asset>();
const API = "/v1_1/test";

const server = {
  port: Number(process.env.FAKE_CLOUDINARY_PORT),
  async fetch(request: Request) {
    const { pathname } = new URL(request.url);
    const route = `${request.method} ${pathname}`;

    if (route === "POST /assets") {
      for (const asset of (await request.json()) as Asset[]) {
        assets.set(asset.public_id, asset);
      }
      return Response.json({});
    }
    if (route === "GET /assets") {
      return Response.json([...assets.keys()]);
    }

    const resourcePath = `${API}/resources/image/upload`;
    if (request.method === "GET" && pathname.startsWith(`${resourcePath}/`)) {
      const publicId = pathname.slice(resourcePath.length + 1);
      const asset = assets.get(decodeURIComponent(publicId));
      return asset ? Response.json(asset) : error(404);
    }

    const isPrefixDelete = route === `DELETE ${resourcePath}`;
    if (isPrefixDelete || route === `POST ${API}/image/destroy`) {
      const params = await request.formData();
      if (!["true", "1"].includes(String(params.get("invalidate")))) {
        return error(400);
      }

      const matches = [...assets.values()].filter(({ public_id }) =>
        isPrefixDelete
          ? public_id.startsWith(String(params.get("prefix")))
          : public_id === params.get("public_id"),
      );
      if (matches[0]?.undeletable) return error(500);

      // One asset per page, so callers have to follow next_cursor.
      if (matches[0]) assets.delete(matches[0].public_id);
      return Response.json(matches.length > 1 ? { next_cursor: "next" } : {});
    }

    return error(404);
  },
};

function error(status: number) {
  return Response.json({ error: { message: "Fake error" } }, { status });
}

export default server;
