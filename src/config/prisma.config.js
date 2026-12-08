const path = require("path");
const { pathToFileURL } = require("url");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });
const { PrismaClient } = require("@prisma/client");
const { PrismaLibSql } = require("@prisma/adapter-libsql");

const resolveSqliteUrl = (rawUrl) => {
  const value = rawUrl || "file:./prisma/dev.db";
  if (value.startsWith("file:") && !value.startsWith("file:///") && value !== "file::memory:") {
    const relPath = value.slice("file:".length);
    const absPath = path.isAbsolute(relPath)
      ? relPath
      : path.resolve(__dirname, "../..", relPath);
    return pathToFileURL(absPath).href;
  }
  return value;
};

const adapter = new PrismaLibSql({
  url: resolveSqliteUrl(process.env.DATABASE_URL),
});

const prisma = new PrismaClient({ adapter });

module.exports = prisma;