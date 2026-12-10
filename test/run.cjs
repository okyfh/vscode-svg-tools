async function run() {
  await require("./file-decoration.cjs").run();
  await require("./outline.cjs").run();
}

module.exports = { run };
