const path = require('path')
const { DefinePlugin } = require('@rspack/core')

/** 只给本地调试用：把 scripts/bold-check.ts 打成一个 node 可执行的包 */
module.exports = {
  mode: 'development',
  target: 'node',
  entry: process.env.ENTRY || './scripts/bold-check.ts',
  output: {
    path: path.resolve(__dirname, '..', 'tmp', process.env.OUTDIR || 'bold-check'),
    filename: 'run.cjs',
    library: { type: 'commonjs2' },
  },
  plugins: [new DefinePlugin({ __API_ORIGIN__: JSON.stringify('https://api.deepseek.com') })],
  resolve: {
    extensions: ['.tsx', '.ts', '.js'],
    extensionAlias: { '.js': ['.ts', '.tsx', '.js'] },
  },
  module: {
    rules: [
      {
        test: /\.ts$/,
        exclude: /node_modules/,
        use: {
          loader: 'builtin:swc-loader',
          options: {
            jsc: { parser: { syntax: 'typescript' }, target: 'es2022' },
          },
        },
      },
    ],
  },
}
