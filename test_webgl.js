// WebGL能力检测脚本
// 在Electron控制台中运行此脚本

console.log('🔍 === WebGL能力检测 ===\n');

// 1. 检查WebGL支持
const canvas = document.createElement('canvas');
const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
const gl2 = canvas.getContext('webgl2');

console.log('1. WebGL支持情况:');
console.log('   WebGL1:', !!gl);
console.log('   WebGL2:', !!gl2);
console.log('');

if (gl) {
  // 2. 显卡信息
  console.log('2. 显卡信息:');
  console.log('   Vendor:', gl.getParameter(gl.VENDOR));
  console.log('   Renderer:', gl.getParameter(gl.RENDERER));
  console.log('   Version:', gl.getParameter(gl.VERSION));
  console.log('   Shading Language:', gl.getParameter(gl.SHADING_LANGUAGE_VERSION));
  console.log('');

  // 3. 能力限制
  console.log('3. 能力限制:');
  console.log('   最大纹理尺寸:', gl.getParameter(gl.MAX_TEXTURE_SIZE));
  console.log('   最大viewport尺寸:', gl.getParameter(gl.MAX_VIEWPORT_DIMS));
  console.log('   支持的压缩纹理:', gl.getSupportedExtensions());
  console.log('');

  // 4. 上下文数量检查
  console.log('4. 上下文数量:');
  const contexts = document.querySelectorAll('canvas');
  console.log('   Canvas元素数量:', contexts.length);
  console.log('');

  // 5. WebGL警告
  if (gl.getParameter(gl.RENDERER).includes('llvmpipe') ||
      gl.getParameter(gl.RENDERER).includes('software')) {
    console.log('⚠️  检测到软件渲染 (llvmpipe)');
    console.log('   建议：优化VMware 3D设置或使用物理机\n');
  }
}

console.log('=== 检测完成 ===\n');
