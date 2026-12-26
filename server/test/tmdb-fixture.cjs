global.fetch = async () => ({
  ok: true,
  json: async () => ({ results: [{ id: 101, title: "First" }, { id: 202, title: "Second" }] }),
});
