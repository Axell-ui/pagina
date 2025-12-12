const { src, dest, watch, series } = require('gulp');
const sass = require('gulp-sass')(require('sass'));
const rename = require('gulp-rename');

// Tarea para compilar SCSS a CSS
function compileSass() {
  // src() indica la ubicación de los archivos SCSS de origen
  // `src/scss/**/*.scss` busca todos los archivos .scss en la carpeta src/scss
  return src('public/scss/**/*.scss')
    .pipe(sass().on('error', sass.logError))
    .pipe(rename('index.css')) // Agrega esta línea para renombrar el archivo de salida
    .pipe(dest('src')); // Y esta línea para que se guarde en la carpeta correcta
}

// Tarea para vigilar cambios en los archivos SCSS
function watchFiles() {
  watch('public/scss/**/*.scss', compileSass);
}

// Tarea principal (ejecutada con 'gulp' en la terminal)
exports.default = series(compileSass, watchFiles);