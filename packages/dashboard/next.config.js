/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@clawheart/scanner', '@clawheart/security', '@clawheart/prompt-guard'],
  serverExternalPackages: ['better-sqlite3'],
}

export default nextConfig
