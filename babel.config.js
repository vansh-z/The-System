module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Bundles the SQL migrations into the app as text.
    plugins: [['inline-import', { extensions: ['.sql'] }]],
  };
};
