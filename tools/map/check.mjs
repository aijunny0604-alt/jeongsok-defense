// 모든 맵의 Relief.check(): 가려진 자리와 도로를 진짜 카메라 자리에서 잰다
export default async ({ ev, start, size }) => { await start({ play: false }); console.log(size.w, await ev(() => { G.mode = 'x'; return MAPS.map(m => { World.load(m); const c = Relief.check(); return [m.key, c.cells, '가린 자리 ' + c.hiddenCells, '가린 길 ' + c.hiddenRoad, '가파름 ' + c.steep, '가까움 ' + c.close].join(' | '); }).join('\n'); })); };
