module.exports = {
  apps: [
    {
      name: "smartfarm-next",
      cwd: __dirname,
      script: "./node_modules/next/dist/bin/next",
      args: "start",
      env: { NODE_ENV: "production" },
    },
    {
      name: "smartfarm-sensor-logger",
      cwd: __dirname,
      script: "./workers/sensor-logger.ts",
      interpreter: "node",
      node_args: "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
      env: { NODE_ENV: "production" },
      restart_delay: 5000,
      kill_timeout: 60000,
    },
  ],
};
