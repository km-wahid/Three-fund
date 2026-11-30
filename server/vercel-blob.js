import { del, get, put } from "@vercel/blob";

export const vercelBlobStore = {
  async get(filename) {
    const result = await get(`portfolio/${filename}`, { access: "private" });
    return result?.stream ? new Response(result.stream).arrayBuffer() : null;
  },
  async set(filename, data) {
    await put(`portfolio/${filename}`, data, {
      access: "private",
      contentType: "image/webp",
      addRandomSuffix: false,
      allowOverwrite: false,
    });
  },
  async delete(filename) {
    await del(`portfolio/${filename}`);
  },
};
