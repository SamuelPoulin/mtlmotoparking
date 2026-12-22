const ASSETS_URL = `http://localhost:${process.env.FAKE_CLOUDINARY_PORT}/assets`;

export async function seedAssets(
  assets: { public_id: string; created_at?: string; undeletable?: boolean }[],
) {
  await fetch(ASSETS_URL, { method: "POST", body: JSON.stringify(assets) });
}

export async function listAssets(): Promise<string[]> {
  return (await fetch(ASSETS_URL)).json();
}
