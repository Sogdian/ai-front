// две функции с ОДИНАКОВЫМ кодом
const a = (x) => x + 1;
const b = (x) => x + 1;
console.log("одинаковый код, но это один и тот же объект?", a === b);

// функция, созданная ОДИН РАЗ при загрузке файла
const outside = (x) => x + 1;

// имитация компонента: его тело выполняется на каждый рендер
function render() {
    const wrapper = (x) => outside(x);   // обёртка создаётся заново
    return { outside, wrapper };
}

const r1 = render();
const r2 = render();

console.log("outside после двух рендеров тот же объект?", r1.outside === r2.outside);
console.log("wrapper после двух рендеров тот же объект?", r1.wrapper === r2.wrapper);
