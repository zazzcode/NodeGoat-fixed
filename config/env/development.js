module.exports = {
   environmentalScripts: [
      // jshint -W101
      `<script>document.write("<script src='http://" + (location.host || "localhost").split(":")[0] + ":35729/livereload.js'></" + "script>");</script>`
      // jshint +W101
   ]
};
