import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  output: "standalone", // gera .next/standalone/server.js para rodar na VPS com Node
  serverExternalPackages: ["mysql2", "nodemailer"],
};

export default nextConfig;
