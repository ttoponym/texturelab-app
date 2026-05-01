import React, { useState, useRef, useEffect } from 'react';
import { Download, Plus, Trash2, Sliders, Palette, Layers, GripVertical, Waves } from 'lucide-react';

export default function App() {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);

  const dragItem = useRef(null);
  const dragOverItem = useRef(null);

  const noiseCanvasRef = useRef(null);
  const lastGrainOpacity = useRef(null);
  const lastNoiseSize = useRef(null);

  const swirlCanvasRef = useRef(null);
  const swirlSettingsRef = useRef(null);

  const [resolution, setResolution] = useState({ width: 3840, height: 2160 });
  const [previewSize, setPreviewSize] = useState({ width: 800, height: 450 });
  
  const [swirlOpacity, setSwirlOpacity] = useState(0.4);
  const [swirlFrequency, setSwirlFrequency] = useState(3);
  const [swirlAmplitude, setSwirlAmplitude] = useState(1);
  const [swirlBlur, setSwirlBlur] = useState(15);
  const [swirlAngle, setSwirlAngle] = useState(45);
  const [swirlBlendMode, setSwirlBlendMode] = useState('overlay');
  const [swirlType, setSwirlType] = useState('sine');
  const [swirlOffsetX, setSwirlOffsetX] = useState(0);
  const [swirlOffsetY, setSwirlOffsetY] = useState(0);

  const [grainOpacity, setGrainOpacity] = useState(0.15);

  const [exportFormat, setExportFormat] = useState('png');
  const [isCustomRes, setIsCustomRes] = useState(false);

  const [palette, setPalette] = useState([
    '#E69F43', '#CF5E3E', '#BA4845', '#9F404B', 
    '#7E9AC8', '#3F4666', '#427F83', '#F6F6F2', '#040616'
  ]);
  const linkedNodesRef = useRef([]);

  const [bgColor, setBgColor] = useState('#ffffff');

  const [nodes, setNodes] = useState([
    { id: 1, x: 0.2, y: 0.2, color: '#E69F43', radius: 0.6, intensity: 1, angle: 45, stretch: 2, falloff: 1.5 },
    { id: 2, x: 0.8, y: 0.3, color: '#BA4845', radius: 0.7, intensity: 1, angle: -30, stretch: 1.5, falloff: 1 },
    { id: 3, x: 0.5, y: 0.8, color: '#427F83', radius: 0.5, intensity: 1, angle: 90, stretch: 1, falloff: 1 },
  ]);

  const [activeNode, setActiveNode] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragEnabledId, setDragEnabledId] = useState(null);

  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const { clientWidth, clientHeight } = containerRef.current;
        const safeWidth = Math.max(1, clientWidth);
        const safeHeight = Math.max(1, clientHeight);

        const aspect = resolution.width / resolution.height;
        let newW = Math.max(1, safeWidth - 40);
        let newH = Math.max(1, newW / aspect);
        
        if (newH > safeHeight - 40) {
          newH = Math.max(1, safeHeight - 40);
          newW = Math.max(1, newH * aspect);
        }
        setPreviewSize({ width: newW, height: newH });
      }
    };

    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [resolution]);

  const drawGradient = (ctx, width, height, isExport = false) => {
    if (width <= 0 || height <= 0) return;

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, width, height);

    ctx.globalCompositeOperation = 'source-over';

    const hex2rgb = (hex) => {
      let cleanHex = hex.replace('#', '');
      if (cleanHex.length === 3) {
        cleanHex = cleanHex.split('').map(c => c + c).join('');
      }
      const v = parseInt(cleanHex, 16);
      if (isNaN(v)) return [0, 0, 0];
      return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
    };

    const reversedNodes = [...nodes].reverse();

    reversedNodes.forEach(node => {
      const x = node.x * width;
      const y = node.y * height;
      const r = Math.max(0.1, node.radius * Math.max(width, height));
      const angle = node.angle || 0;
      const stretch = node.stretch || 1;
      const falloff = node.falloff || 1;
      
      const [rVal, gVal, bVal] = hex2rgb(node.color);

      const buildGradientStops = (grad, intensityMult = 1, customFalloff = falloff) => {
        const stopCount = 20; 
        for (let j = 0; j <= stopCount; j++) {
            const t = j / stopCount;
            const alpha = node.intensity * intensityMult * Math.pow(1 - t, customFalloff);
            grad.addColorStop(t, `rgba(${rVal}, ${gVal}, ${bVal}, ${alpha})`);
        }
      };

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((angle * Math.PI) / 180);
      ctx.scale(stretch, 1);

      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      buildGradientStops(gradient, 1, falloff);

      ctx.fillStyle = gradient;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.restore();
    });

    if (swirlOpacity > 0) {
      const currentSwirlSettings = `${width}-${height}-${swirlFrequency}-${swirlAmplitude}-${swirlBlur}-${swirlAngle}-${swirlType}-${swirlOffsetX}-${swirlOffsetY}`;
      
      if (!swirlCanvasRef.current || swirlSettingsRef.current !== currentSwirlSettings) {
        const offscreenSwirl = document.createElement('canvas');
        offscreenSwirl.width = width;
        offscreenSwirl.height = height;
        const sCtx = offscreenSwirl.getContext('2d');
        
        const offsetX = width * swirlOffsetX;
        const offsetY = height * swirlOffsetY;

        sCtx.translate((width / 2) + offsetX, (height / 2) + offsetY);
        sCtx.rotate((swirlAngle * Math.PI) / 180);

        if (swirlBlur > 0) {
          const scaledBlur = swirlBlur * (Math.max(width, height) / 1000);
          sCtx.filter = `blur(${scaledBlur}px)`;
        }

        const maxDim = Math.max(width, height) * 3.5;
        const waveSpacing = maxDim / (swirlFrequency * 5); 
        const startY = -maxDim / 2;
        const endY = maxDim / 2;

        const getWaveform = (t, type) => {
          switch(type) {
            case 'square': return Math.sin(t) >= 0 ? 1 : -1;
            case 'triangle': return Math.asin(Math.sin(t)) * (2 / Math.PI);
            case 'sawtooth': 
              let mod = t % (2 * Math.PI);
              if (mod < 0) mod += 2 * Math.PI;
              return (mod / Math.PI) - 1;
            case 'sine':
            default: return Math.sin(t);
          }
        };

        for (let y = startY; y <= endY; y += waveSpacing) {
          sCtx.beginPath();
          
          let isFirst = true;
          for (let x = -maxDim / 2; x <= maxDim / 2; x += 5) {
            const normalizedX = x / maxDim;
            const t1 = normalizedX * Math.PI * swirlFrequency * 2;
            const t2 = (normalizedX * Math.PI * swirlFrequency * 0.8) + (Math.PI / 2);
            
            const wave1 = getWaveform(t1, swirlType) * (waveSpacing * 1.2 * swirlAmplitude);
            const wave2 = getWaveform(t2, swirlType) * (waveSpacing * 0.8 * swirlAmplitude);
            const drawY = y + wave1 + wave2;
            
            if (isFirst) {
              sCtx.moveTo(x, drawY);
              isFirst = false;
            } else {
              sCtx.lineTo(x, drawY);
            }
          }
          
          for (let x = maxDim / 2; x >= -maxDim / 2; x -= 5) {
            const normalizedX = x / maxDim;
            const t1 = normalizedX * Math.PI * swirlFrequency * 2;
            const t2 = (normalizedX * Math.PI * swirlFrequency * 0.8) + (Math.PI / 2);
            
            const wave1 = getWaveform(t1, swirlType) * (waveSpacing * 1.2 * swirlAmplitude);
            const wave2 = getWaveform(t2, swirlType) * (waveSpacing * 0.8 * swirlAmplitude);
            sCtx.lineTo(x, y + waveSpacing + wave1 + wave2);
          }
          
          sCtx.closePath();

          const bandGrad = sCtx.createLinearGradient(0, y - waveSpacing, 0, y + waveSpacing * 2);
          bandGrad.addColorStop(0, `rgba(255, 255, 255, 0.7)`);  
          bandGrad.addColorStop(0.3, `rgba(255, 255, 255, 0)`);  
          bandGrad.addColorStop(0.7, `rgba(0, 0, 0, 0)`);        
          bandGrad.addColorStop(1, `rgba(0, 0, 0, 0.8)`);        
          
          sCtx.fillStyle = bandGrad;
          sCtx.fill();
        }

        swirlCanvasRef.current = offscreenSwirl;
        swirlSettingsRef.current = currentSwirlSettings;
      }

      ctx.save();
      ctx.globalCompositeOperation = swirlBlendMode;
      ctx.globalAlpha = swirlOpacity; 
      ctx.drawImage(swirlCanvasRef.current, 0, 0);
      ctx.restore();
    }

    if (grainOpacity > 0) {
      ctx.globalCompositeOperation = 'soft-light';
      
      const noiseSize = isExport ? 1024 : 512; 
      
      if (!noiseCanvasRef.current || lastGrainOpacity.current !== grainOpacity || lastNoiseSize.current !== noiseSize) {
        const offscreen = document.createElement('canvas');
        offscreen.width = noiseSize;
        offscreen.height = noiseSize;
        const oCtx = offscreen.getContext('2d');
        
        const imgData = oCtx.createImageData(noiseSize, noiseSize);
        const data = imgData.data;
        
        for (let i = 0; i < data.length; i += 4) {
          const val = Math.random() * 255;
          data[i] = val;     
          data[i+1] = val;   
          data[i+2] = val;   
          data[i+3] = grainOpacity * 255; 
        }
        
        oCtx.putImageData(imgData, 0, 0);
        
        noiseCanvasRef.current = offscreen;
        lastGrainOpacity.current = grainOpacity;
        lastNoiseSize.current = noiseSize;
      }

      for(let x = 0; x < width; x += noiseSize) {
        for(let y = 0; y < height; y += noiseSize) {
          ctx.drawImage(noiseCanvasRef.current, x, y);
        }
      }
    }

    ctx.globalCompositeOperation = 'source-over';

    if (!isExport) {
      reversedNodes.forEach(node => {
        const nx = node.x * width;
        const ny = node.y * height;
        const angle = node.angle || 0;
        const stretch = node.stretch || 1;
        
        ctx.save();
        ctx.translate(nx, ny);
        ctx.rotate((angle * Math.PI) / 180);
        
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fillStyle = activeNode === node.id ? '#ffffff' : node.color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = activeNode === node.id ? '#000000' : '#ffffff';
        ctx.stroke();

        if (activeNode === node.id) {
          ctx.beginPath();
          ctx.ellipse(0, 0, 14 * stretch, 14, 0, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
          ctx.setLineDash([4, 4]);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(14 * stretch, 0);
          ctx.lineTo(24 * stretch, 0);
          ctx.setLineDash([]);
          ctx.stroke();
        }
        
        ctx.restore();
      });
    }
  };

  useEffect(() => {
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      drawGradient(ctx, previewSize.width, previewSize.height, false);
    }
  }, [nodes, swirlOpacity, swirlFrequency, swirlAmplitude, swirlBlur, swirlAngle, swirlBlendMode, swirlType, swirlOffsetX, swirlOffsetY, grainOpacity, bgColor, previewSize, activeNode]);

  const getPointerPos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    let clientX, clientY;

    if (e.touches && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    return {
      x: (clientX - rect.left) / rect.width,
      y: (clientY - rect.top) / rect.height
    };
  };

  const handlePointerDown = (e) => {
    if (e.touches) e.preventDefault();
    
    const { x, y } = getPointerPos(e);
    const minDist = 0.05; 

    const hitNode = nodes.find(node => {
      const dist = Math.sqrt(Math.pow(node.x - x, 2) + Math.pow(node.y - y, 2));
      return dist < minDist;
    });

    if (hitNode) {
      setActiveNode(hitNode.id);
      setIsDragging(true);
    } else {
      setActiveNode(null);
    }
  };

  const handlePointerMove = (e) => {
    if (!isDragging || !activeNode) return;
    if (e.touches) e.preventDefault();

    const { x, y } = getPointerPos(e);
    
    setNodes(nodes.map(node => 
      node.id === activeNode 
        ? { ...node, x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) } 
        : node
    ));
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  const handleDragStart = (e, position) => {
    dragItem.current = position;
  };

  const handleDragEnter = (e, position) => {
    dragOverItem.current = position;
  };

  const handleDragEnd = () => {
    if (dragItem.current !== null && dragOverItem.current !== null && dragItem.current !== dragOverItem.current) {
      const copyListItems = [...nodes];
      const dragItemContent = copyListItems[dragItem.current];
      copyListItems.splice(dragItem.current, 1);
      copyListItems.splice(dragOverItem.current, 0, dragItemContent);
      dragItem.current = null;
      dragOverItem.current = null;
      setNodes(copyListItems);
    }
    setDragEnabledId(null); 
  };

  const addNodeWithColor = (color = null) => {
    const newNode = {
      id: Date.now(),
      x: Math.random() * 0.8 + 0.1,
      y: Math.random() * 0.8 + 0.1,
      color: color || '#' + Math.floor(Math.random()*16777215).toString(16).padStart(6, '0'),
      radius: 0.5,
      intensity: 1,
      angle: 0,
      stretch: 1,
      falloff: 1
    };
    setNodes([newNode, ...nodes]); 
    setActiveNode(newNode.id);
  };

  const addNode = () => addNodeWithColor();

  const removeNode = (id) => {
    if (nodes.length <= 1) return; 
    setNodes(nodes.filter(n => n.id !== id));
    if (activeNode === id) setActiveNode(null);
  };

  const updateNode = (id, key, value) => {
    setNodes(nodes.map(node => node.id === id ? { ...node, [key]: value } : node));
  };

  const handlePaletteChange = (index, newColor) => {
    const upperNewColor = newColor.toUpperCase();
    
    const newPalette = [...palette];
    newPalette[index] = upperNewColor;
    setPalette(newPalette);

    if (linkedNodesRef.current.length > 0) {
      setNodes(prevNodes => prevNodes.map(node => 
        linkedNodesRef.current.includes(node.id)
          ? { ...node, color: upperNewColor } 
          : node
      ));
    }
  };

  const handleExport = () => {
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = resolution.width;
    exportCanvas.height = resolution.height;
    const ctx = exportCanvas.getContext('2d');
    
    drawGradient(ctx, resolution.width, resolution.height, true);

    const link = document.createElement('a');
    
    if (exportFormat === 'jpg') {
      link.download = `brand-texture-${Date.now()}-cmyk-ready.jpg`;
      link.href = exportCanvas.toDataURL('image/jpeg', 1.0); 
    } else {
      link.download = `brand-texture-${Date.now()}-rgb.png`;
      link.href = exportCanvas.toDataURL('image/png'); 
    }
    
    link.click();
  };

  return (
    <div className="flex h-screen bg-gray-950 text-white font-sans overflow-hidden">
      
      {/* Sidebar Controls */}
      <div className="w-80 bg-gray-900 border-r border-gray-800 flex flex-col shadow-xl z-10 shrink-0">
        <div className="p-5 border-b border-gray-800">
          <h1 className="text-xl font-bold flex items-center gap-2 text-indigo-400">
            <Layers size={24} />
            TextureLab Pro
          </h1>
          <p className="text-xs text-gray-400 mt-1">High-Res Brand Gradients</p>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6 custom-scrollbar">
          
          {/* Global Settings */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wider flex items-center gap-2">
              <Sliders size={16} /> Global Settings
            </h2>
            
            <div className="space-y-2">
              <label className="text-xs text-gray-400">Base Background Color</label>
              <div className="flex items-center gap-2">
                <input 
                  type="color" 
                  value={bgColor} 
                  onChange={(e) => setBgColor(e.target.value)}
                  className="w-8 h-8 rounded cursor-pointer border-0 p-0 bg-transparent"
                />
                <span className="text-sm font-mono">{bgColor}</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between">
                <label className="text-xs text-gray-400">Export Resolution</label>
              </div>
              <select 
                className="w-full bg-gray-800 border border-gray-700 rounded p-2 text-sm focus:border-indigo-500 focus:outline-none"
                value={isCustomRes ? 'custom' : `${resolution.width}x${resolution.height}`}
                onChange={(e) => {
                  if (e.target.value === 'custom') {
                    setIsCustomRes(true);
                  } else {
                    setIsCustomRes(false);
                    const [w, h] = e.target.value.split('x');
                    setResolution({ width: parseInt(w), height: parseInt(h) });
                  }
                }}
              >
                <option value="1920x1080">1080p (1920x1080)</option>
                <option value="3840x2160">4K UHD (3840x2160)</option>
                <option value="7680x4320">8K UHD (7680x4320)</option>
                <option value="2480x3508">A4 Print 300DPI (2480x3508)</option>
                <option value="custom">Custom Size...</option>
              </select>
              
              {isCustomRes && (
                <div className="flex gap-2 mt-2">
                  <div className="flex-1">
                    <label className="text-[10px] text-gray-500 uppercase">Width</label>
                    <input 
                      type="number" 
                      value={resolution.width}
                      onChange={(e) => setResolution(prev => ({ ...prev, width: parseInt(e.target.value) || 100 }))}
                      className="w-full bg-gray-900 border border-gray-700 rounded p-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="text-[10px] text-gray-500 uppercase">Height</label>
                    <input 
                      type="number" 
                      value={resolution.height}
                      onChange={(e) => setResolution(prev => ({ ...prev, height: parseInt(e.target.value) || 100 }))}
                      className="w-full bg-gray-900 border border-gray-700 rounded p-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-xs text-gray-400">Export Format</label>
              <div className="flex gap-2">
                <button 
                  onClick={() => setExportFormat('png')}
                  className={`flex-1 py-1.5 text-xs rounded border ${exportFormat === 'png' ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-700'}`}
                >
                  PNG (RGB/HEX)
                </button>
                <button 
                  onClick={() => setExportFormat('jpg')}
                  className={`flex-1 py-1.5 text-xs rounded border ${exportFormat === 'jpg' ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-700'}`}
                >
                  JPG (CMYK-Ready)
                </button>
              </div>
              {exportFormat === 'jpg' && <p className="text-[10px] text-gray-500">Note: Browser exports standard JPG. Convert to actual CMYK profile in post-production (e.g. Photoshop).</p>}
            </div>
          </div>

          <hr className="border-gray-800" />

          {/* Global Swirl Layer */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wider flex items-center gap-2">
                <Waves size={16} /> Global Swirl / Fluid
              </h2>
            </div>
            
            <div className="space-y-3 bg-gray-800/50 p-3 rounded-lg border border-gray-700">
              <div className="space-y-1">
                <div className="flex justify-between">
                  <label className="text-[10px] text-gray-400 uppercase">Swirl Intensity</label>
                  <span className="text-[10px] text-indigo-400">{Math.round(swirlOpacity * 100)}%</span>
                </div>
                <input 
                  type="range" min="0" max="1" step="0.05" 
                  value={swirlOpacity}
                  onChange={(e) => setSwirlOpacity(parseFloat(e.target.value))}
                  className="w-full accent-indigo-500 h-1.5 bg-gray-700 rounded-lg appearance-none"
                />
              </div>

              {swirlOpacity > 0 && (
                <>
                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <label className="text-[10px] text-gray-400 uppercase">Wave Frequency</label>
                      <span className="text-[10px] text-indigo-400">{swirlFrequency}x</span>
                    </div>
                    <input 
                      type="range" min="1" max="10" step="0.5" 
                      value={swirlFrequency}
                      onChange={(e) => setSwirlFrequency(parseFloat(e.target.value))}
                      className="w-full accent-indigo-500 h-1.5 bg-gray-700 rounded-lg appearance-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <label className="text-[10px] text-gray-400 uppercase">Wave Amplitude</label>
                      <span className="text-[10px] text-indigo-400">{swirlAmplitude}x</span>
                    </div>
                    <input 
                      type="range" min="0" max="3" step="0.1" 
                      value={swirlAmplitude}
                      onChange={(e) => setSwirlAmplitude(parseFloat(e.target.value))}
                      className="w-full accent-indigo-500 h-1.5 bg-gray-700 rounded-lg appearance-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <label className="text-[10px] text-gray-400 uppercase">Edge Softness (Blur)</label>
                      <span className="text-[10px] text-indigo-400">{swirlBlur}</span>
                    </div>
                    <input 
                      type="range" min="0" max="50" step="1" 
                      value={swirlBlur}
                      onChange={(e) => setSwirlBlur(parseInt(e.target.value))}
                      className="w-full accent-indigo-500 h-1.5 bg-gray-700 rounded-lg appearance-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <label className="text-[10px] text-gray-400 uppercase">Rotation Angle</label>
                      <span className="text-[10px] text-indigo-400">{swirlAngle}°</span>
                    </div>
                    <input 
                      type="range" min="0" max="360" step="1" 
                      value={swirlAngle}
                      onChange={(e) => setSwirlAngle(parseInt(e.target.value))}
                      className="w-full accent-indigo-500 h-1.5 bg-gray-700 rounded-lg appearance-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <label className="text-[10px] text-gray-400 uppercase">X Offset</label>
                      <span className="text-[10px] text-indigo-400">{Math.round(swirlOffsetX * 100)}%</span>
                    </div>
                    <input 
                      type="range" min="-1" max="1" step="0.05" 
                      value={swirlOffsetX}
                      onChange={(e) => setSwirlOffsetX(parseFloat(e.target.value))}
                      className="w-full accent-indigo-500 h-1.5 bg-gray-700 rounded-lg appearance-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <label className="text-[10px] text-gray-400 uppercase">Y Offset</label>
                      <span className="text-[10px] text-indigo-400">{Math.round(swirlOffsetY * 100)}%</span>
                    </div>
                    <input 
                      type="range" min="-1" max="1" step="0.05" 
                      value={swirlOffsetY}
                      onChange={(e) => setSwirlOffsetY(parseFloat(e.target.value))}
                      className="w-full accent-indigo-500 h-1.5 bg-gray-700 rounded-lg appearance-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 uppercase block mb-1">Wave Type</label>
                    <select 
                      className="w-full bg-gray-900 border border-gray-600 rounded p-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                      value={swirlType}
                      onChange={(e) => setSwirlType(e.target.value)}
                    >
                      <option value="sine">Sine (Organic/Smooth)</option>
                      <option value="triangle">Triangle (Angular/Folded)</option>
                      <option value="square">Square (Steps/Bands)</option>
                      <option value="sawtooth">Sawtooth (Sharp Ridges)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 uppercase block mb-1">Blend Mode</label>
                    <select 
                      className="w-full bg-gray-900 border border-gray-600 rounded p-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                      value={swirlBlendMode}
                      onChange={(e) => setSwirlBlendMode(e.target.value)}
                    >
                      <option value="overlay">Overlay (High Contrast)</option>
                      <option value="soft-light">Soft Light (Smooth)</option>
                      <option value="color-dodge">Color Dodge (Bright Peaks)</option>
                      <option value="multiply">Multiply (Dark Shadows)</option>
                    </select>
                  </div>
                </>
              )}
            </div>
          </div>

          <hr className="border-gray-800" />

          {/* Grain Controls */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wider">Grain Texture</h2>
            
            <div className="space-y-2">
              <div className="flex justify-between">
                <label className="text-xs text-gray-400">Grain Intensity</label>
                <span className="text-xs text-indigo-400">{Math.round((grainOpacity / 0.4) * 100)}%</span>
              </div>
              <input 
                type="range" 
                min="0.1" max="0.4" step="0.005" 
                value={grainOpacity}
                onChange={(e) => setGrainOpacity(parseFloat(e.target.value))}
                className="w-full accent-indigo-500"
              />
            </div>
          </div>

          <hr className="border-gray-800" />

          {/* Brand Palette */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wider">Brand Palette</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {palette.map((color, i) => (
                <div key={i} className="relative">
                  <button
                    onClick={() => activeNode ? updateNode(activeNode, 'color', color) : addNodeWithColor(color)}
                    onDoubleClick={() => {
                      linkedNodesRef.current = nodes
                        .filter(n => n.color.toUpperCase() === color.toUpperCase())
                        .map(n => n.id);
                      document.getElementById(`palette-edit-${i}`).click();
                    }}
                    className="w-8 h-8 rounded-full border border-gray-600 hover:scale-110 transition-transform shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-indigo-500 block"
                    style={{ backgroundColor: color }}
                    title={`Apply or Double-Click to Edit`}
                  />
                  <input
                    id={`palette-edit-${i}`}
                    type="color"
                    value={color}
                    onChange={(e) => handlePaletteChange(i, e.target.value)}
                    className="absolute top-0 left-0 w-0 h-0 opacity-0 pointer-events-none"
                  />
                </div>
              ))}
            </div>
            <p className="text-[10px] text-gray-500 leading-tight">Click to apply. Double-click a swatch to edit (auto-updates linked nodes).</p>
          </div>

          <hr className="border-gray-800" />

          {/* Color Nodes */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wider flex items-center gap-2">
                <Palette size={16} /> Color Emanators
              </h2>
              <button 
                onClick={addNode}
                className="p-1 hover:bg-gray-800 rounded text-indigo-400 transition-colors"
                title="Add Color Point"
              >
                <Plus size={18} />
              </button>
            </div>

            <div className="space-y-3">
              {nodes.map((node, i) => (
                <div 
                  key={node.id} 
                  draggable={dragEnabledId === node.id}
                  onDragStart={(e) => handleDragStart(e, i)}
                  onDragEnter={(e) => handleDragEnter(e, i)}
                  onDragEnd={handleDragEnd}
                  onDragOver={(e) => e.preventDefault()}
                  className={`p-3 rounded-lg border transition-all ${dragEnabledId === node.id ? 'cursor-grab active:cursor-grabbing' : ''} ${activeNode === node.id ? 'bg-gray-800 border-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.2)]' : 'bg-gray-800/50 border-gray-700 hover:border-gray-600'}`}
                  onClick={() => setActiveNode(node.id)}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div 
                        onMouseEnter={() => setDragEnabledId(node.id)}
                        onMouseLeave={() => setDragEnabledId(null)}
                        className="cursor-grab active:cursor-grabbing p-1 -ml-1 text-gray-500 hover:text-indigo-400 transition-colors"
                      >
                        <GripVertical size={14} />
                      </div>
                      <div 
                        className="w-6 h-6 rounded-full shadow-inner border border-gray-600"
                        style={{ backgroundColor: node.color }}
                      />
                      <span className="text-sm font-medium">Point {i + 1}</span>
                    </div>
                    <button 
                      onClick={(e) => { e.stopPropagation(); removeNode(node.id); }}
                      className="text-gray-500 hover:text-red-400 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  
                  <div className="space-y-3">
                    <div className="flex gap-2">
                      <input 
                        type="color" 
                        value={node.color} 
                        onChange={(e) => updateNode(node.id, 'color', e.target.value)}
                        className="w-8 h-8 rounded cursor-pointer border-0 p-0 bg-transparent flex-shrink-0"
                      />
                      <input 
                        type="text" 
                        value={node.color}
                        onChange={(e) => updateNode(node.id, 'color', e.target.value)}
                        className="flex-1 bg-gray-900 border border-gray-700 rounded px-2 text-sm font-mono focus:border-indigo-500 focus:outline-none uppercase"
                      />
                    </div>
                    
                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <label className="text-[10px] text-gray-400 uppercase">Spread (Radius)</label>
                      </div>
                      <input 
                        type="range" min="0.1" max="2" step="0.05" 
                        value={node.radius}
                        onChange={(e) => updateNode(node.id, 'radius', parseFloat(e.target.value))}
                        className="w-full accent-indigo-500 h-1.5 bg-gray-700 rounded-lg appearance-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <label className="text-[10px] text-gray-400 uppercase">Gradient Falloff</label>
                        <span className="text-[10px] text-indigo-400">{node.falloff || 1}x</span>
                      </div>
                      <input 
                        type="range" min="0.1" max="5" step="0.1" 
                        value={node.falloff || 1}
                        onChange={(e) => updateNode(node.id, 'falloff', parseFloat(e.target.value))}
                        className="w-full accent-indigo-500 h-1.5 bg-gray-700 rounded-lg appearance-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <label className="text-[10px] text-gray-400 uppercase">Flow Direction</label>
                        <span className="text-[10px] text-indigo-400">{node.angle || 0}°</span>
                      </div>
                      <input 
                        type="range" min="0" max="360" step="1" 
                        value={node.angle || 0}
                        onChange={(e) => updateNode(node.id, 'angle', parseInt(e.target.value))}
                        className="w-full accent-indigo-500 h-1.5 bg-gray-700 rounded-lg appearance-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <label className="text-[10px] text-gray-400 uppercase">Liquid Stretch</label>
                        <span className="text-[10px] text-indigo-400">{node.stretch || 1}x</span>
                      </div>
                      <input 
                        type="range" min="1" max="5" step="0.1" 
                        value={node.stretch || 1}
                        onChange={(e) => updateNode(node.id, 'stretch', parseFloat(e.target.value))}
                        className="w-full accent-indigo-500 h-1.5 bg-gray-700 rounded-lg appearance-none"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="p-5 border-t border-gray-800 bg-gray-900">
          <button 
            onClick={handleExport}
            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-2.5 px-4 rounded-lg flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-900/50"
          >
            <Download size={18} />
            Export High-Res {exportFormat.toUpperCase()}
          </button>
        </div>
      </div>

      {/* Main Canvas Area */}
      <div 
        className="flex-1 bg-black relative flex items-center justify-center overflow-hidden" 
        ref={containerRef}
      >
        {/* Checkerboard pattern for background */}
        <div className="absolute inset-0 opacity-20 pointer-events-none" style={{
          backgroundImage: 'linear-gradient(45deg, #333 25%, transparent 25%), linear-gradient(-45deg, #333 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #333 75%), linear-gradient(-45deg, transparent 75%, #333 75%)',
          backgroundSize: '20px 20px',
          backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px'
        }} />

        <div className="relative shadow-2xl ring-1 ring-gray-800 rounded-sm overflow-hidden" style={{ touchAction: 'none' }}>
          <canvas
            ref={canvasRef}
            width={previewSize.width}
            height={previewSize.height}
            onMouseDown={handlePointerDown}
            onMouseMove={handlePointerMove}
            onMouseUp={handlePointerUp}
            onMouseLeave={handlePointerUp}
            onTouchStart={handlePointerDown}
            onTouchMove={handlePointerMove}
            onTouchEnd={handlePointerUp}
            onTouchCancel={handlePointerUp}
            className="cursor-crosshair block bg-transparent"
            style={{ width: previewSize.width, height: previewSize.height }}
          />
          
          {/* Overlay instructions */}
          <div className="absolute bottom-4 left-4 bg-black/60 backdrop-blur-sm text-xs text-gray-300 px-3 py-1.5 rounded-full pointer-events-none border border-gray-700/50">
            Drag the nodes on the canvas to move color points.
          </div>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background-color: #374151;
          border-radius: 20px;
        }
        input[type="range"]::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 12px;
          height: 12px;
          background: #818cf8;
          border-radius: 50%;
          cursor: pointer;
        }
      ` }} />
    </div>
  );
}