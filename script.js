const COLORS = {
  blue:'#38bdf8',
  green:'#22c55e',
  red:'#ef4444',
  yellow:'#facc15'
};

const tooltip = d3.select("body")
  .append("div")
  .attr("class","tooltip");

// FORMAT NUMBER
function cleanNumber(value){

  if(value === null || value === undefined) return 0;

  return parseFloat(
    String(value)
      .replace(/\$/g,'')
      .replace(/\./g,'') 
      .replace(',', '.') 
      .trim()
  ) || 0;
}

// LOAD CSV

d3.dsv(";", "superstore.csv").then(data => {
 data.forEach(d => {
  d.Sales = cleanNumber(d.Sales);
  d.Profit = cleanNumber(d.Profit);
  d.Discount = cleanNumber(d.Discount);
  d.Quantity = +d.Quantity;
});

console.log(data.slice(0,5));

  // REMOVE BROKEN ROWS

  data = data.filter(d =>
    !isNaN(d.Sales) &&
    !isNaN(d.Profit) &&
    !isNaN(d.Discount)
  );


  // KPI

  const totalSales = d3.sum(data, d => d.Sales);
  const totalProfit = d3.sum(data, d => d.Profit);

  // UNIQUE ORDER
  const totalOrders = data.length;

  const avgDiscount = d3.mean(data, d => d.Discount);

  document.getElementById('salesKPI').textContent =
    '$' + d3.format('.2f')(totalSales/1000000) + 'M';

  document.getElementById('profitKPI').textContent =
    '$' + d3.format('.0f')(totalProfit/1000) + 'K';

  document.getElementById('ordersKPI').textContent =
    d3.format(',')(totalOrders);

  document.getElementById('discountKPI').textContent =
    d3.format('.1f')(avgDiscount*100) + '%';


  // CATEGORY SALES
  const categorySales = d3.rollups(
    data,
      v => ({
        Sales: d3.sum(v, d => d.Sales),
        Profit: d3.sum(v, d => d.Profit)
      }),
      d => d.Category
    ).map(([Category, val]) => ({
      Category,
      Sales: val.Sales,
      Profit: val.Profit
    }));

  drawBarChart(
    '#categoryChart',
    categorySales,
    'Category',
    'Sales',
    d => d.Category === 'Furniture' ? COLORS.red : COLORS.blue
  );


  // CATEGORY PROFIT
  const categoryProfit = d3.rollups(
    data,
      v => ({
        Profit: d3.sum(v, d => d.Profit),
        Sales: d3.sum(v, d => d.Sales)
      }),
      d => d.Category
    ).map(([Category, val]) => ({
      Category,
      Profit: val.Profit,
      Margin: ((val.Profit / val.Sales) * 100).toFixed(1)
    }));

  drawBarChart(
    '#profitCategoryChart',
    categoryProfit,
    'Category',
    'Profit',
    d => d.Category === 'Furniture'
      ? COLORS.red
      : COLORS.green
  );


  // SUBCATEGORY
  const subCategory = d3.rollups(
  data,
  v => d3.sum(v, d => d.Profit),
  d => d['Sub-Category']
)
.map(([SubCategory, Profit]) => ({SubCategory, Profit}))
.sort((a,b)=>a.Profit-b.Profit);

  drawHorizontalChart(
    '#subCategoryChart',
    subCategory,
    'SubCategory',
    'Profit'
  );


  // REGION
const regionData = d3.rollups(
  data,
  v => ({
    Profit: d3.sum(v, d => d.Profit),
    Sales: d3.sum(v, d => d.Sales)
  }),
  d => d.Region
)
.map(([Region, val]) => ({
  Region,
  Profit: val.Profit,
  Margin: ((val.Profit / val.Sales) * 100).toFixed(1)
}))
.sort((a,b)=>b.Profit-a.Profit);

  drawBarChart(
    '#regionChart',
    regionData,
    'Region',
    'Profit',
  );


  // DISCOUNT SCATTER
  drawScatter(data);

  // TREND CHART
  drawTrendChart(data);
});

// BAR CHART
function drawBarChart(id, data, xKey, yKey){

  const svg = d3.select(id);
  svg.selectAll('*').remove();

  svg.attr('viewBox','0 0 500 320');

  const width = 500;
  const height = 320;

  const margin = {
    top:20,
    right:20,
    bottom:70,
    left:70
  };

  const tooltip = d3.select("body")
    .selectAll(".tooltip")
    .data([null])
    .join("div")
    .attr("class","tooltip");

  const x = d3.scaleBand()
    .domain(data.map(d => d[xKey]))
    .range([margin.left, width-margin.right])
    .padding(0.25);

  const y = d3.scaleLinear()
    .domain([
      Math.min(0, d3.min(data, d => d[yKey])),
      d3.max(data, d => d[yKey])
    ])
    .nice()
    .range([height-margin.bottom, margin.top]);

  // AXIS
  svg.append('g')
    .attr('transform', `translate(0,${height-margin.bottom})`)
    .attr('class','axis')
    .call(d3.axisBottom(x))
    .selectAll("text")
    .style("font-size","11px");

  svg.append('g')
    .attr('transform', `translate(${margin.left},0)`)
    .attr('class','axis')
    .call(
      d3.axisLeft(y)
      .ticks(5)
      .tickFormat(d => '$' + d3.format('.2s')(d))
    );

  // ZERO LINE
  svg.append('line')
    .attr('x1', margin.left)
    .attr('x2', width-margin.right)
    .attr('y1', y(0))
    .attr('y2', y(0))
    .attr('stroke', '#334155')
    .attr('stroke-dasharray', '4 4');

  // COLOR LOGIC
  const maxVal = d3.max(data, d => d[yKey]);
  const minVal = d3.min(data, d => d[yKey]);

  function getColor(d) {
    if (d[yKey] === maxVal) return COLORS.green;   
    if (d[yKey] === minVal) return COLORS.red;      
    return '#64748b';                            
  }

  // BARS
  svg.selectAll('rect')
    .data(data)
    .enter()
    .append('rect')
    .attr('x', d => x(d[xKey]))
    .attr('y', d => d[yKey] >= 0 ? y(d[yKey]) : y(0))
    .attr('width', x.bandwidth())
    .attr('height', d => Math.abs(y(d[yKey]) - y(0)))
    .attr('fill', d => getColor(d))
    .attr('rx',10)

    // HOVER
    .on('mouseover', function(event,d){

      d3.select(this)
        .transition()
        .duration(150)
        .attr('fill', d => {

          const current = getColor(d);

          if(current === COLORS.red) return '#dc2626';
          if(current === COLORS.green) return '#16a34a';

          return '#475569';

        })
        .attr('opacity',1);

      tooltip
        .style('opacity',1)
        .html(`
          <strong>${d[xKey]}</strong><br>
          ${yKey}: $${d3.format(',')(Math.round(d[yKey]))}
          ${d.Profit && yKey !== 'Profit' ? `<br>Profit: $${d3.format(',')(Math.round(d.Profit))}` : ''}
          ${d.Margin !== undefined ? `<br>Margin: ${d.Margin}%` : ''}
      `);
    })

    .on('mousemove', function(event){

      tooltip
        .style('left',(event.pageX + 14)+'px')
        .style('top',(event.pageY - 28)+'px');
    })

    .on('mouseout', function(event,d){

      d3.select(this)
        .transition()
        .duration(150)
        .attr('fill', getColor(d));

      tooltip.style('opacity',0);
    });
}


// HORIZONTAL CHART
function drawHorizontalChart(id, data, labelKey, valueKey){

  const svg = d3.select(id);
  svg.selectAll('*').remove();

  svg.attr('viewBox','0 0 500 350');

  const width = 500;
  const height = 350;

  const margin = {
    top:20,
    right:20,
    bottom:40,
    left:140
  };

  const x = d3.scaleLinear()
    .domain([
      d3.min(data, d => d[valueKey]),
      d3.max(data, d => d[valueKey])
    ])
    .nice()
    .range([margin.left, width-margin.right]);

  const y = d3.scaleBand()
    .domain(data.map(d => d[labelKey]))
    .range([margin.top, height-margin.bottom])
    .padding(0.3);

  svg.append('g')
    .attr('transform', `translate(0,${height-margin.bottom})`)
    .attr('class','axis')
    .call(
      d3.axisBottom(x)
      .ticks(5)
      .tickFormat(d => '$' + d3.format('.2s')(d))
    );

  svg.append('g')
    .attr('transform', `translate(${margin.left},0)`)
    .attr('class','axis')
    .call(d3.axisLeft(y));

  svg.append('line')
    .attr('x1', x(0))
    .attr('x2', x(0))
    .attr('y1', margin.top)
    .attr('y2', height-margin.bottom)
    .attr('stroke', '#334155')
    .attr('stroke-dasharray', '4 4');

 svg.selectAll('rect')
  .data(data)
  .enter()
  .append('rect')

  .attr('x', d => x(Math.min(0,d[valueKey])))
  .attr('y', d => y(d[labelKey]))
  .attr('width', d => Math.abs(x(d[valueKey]) - x(0)))
  .attr('height', y.bandwidth())

  .attr('fill', d => {

    if(d[valueKey] < 0){
      return COLORS.red;
    }

    if(d[valueKey] > 50000){
      return COLORS.green;
    }

    return '#64748b';

  })

  .attr('rx',6)

  // HOVER

  .on('mouseover', function(event,d){

    d3.select(this)
      .transition()
      .duration(150)
      .attr('fill', d => {

        if(d[valueKey] < 0) return '#dc2626';
        if(d[valueKey] > 50000) return '#16a34a';

        return '#475569';

      });

    tooltip
      .style('opacity',1)
      .html(`
        <strong>${d[labelKey]}</strong><br>
        Profit: $${d3.format(',')(Math.round(d[valueKey]))}
      `);

  })

  .on('mousemove', function(event){

    tooltip
      .style('left',(event.pageX + 14)+'px')
      .style('top',(event.pageY - 28)+'px');

  })

  .on('mouseout', function(event,d){

    d3.select(this)
      .transition()
      .duration(150)
      .attr('fill', d => {

        if(d[valueKey] < 0) return COLORS.red;
        if(d[valueKey] > 50000) return COLORS.green;

        return '#64748b';

      });

    tooltip.style('opacity',0);

  });
}


//scatter
function drawScatter(data){

  const svg = d3.select('#discountChart');
  svg.selectAll('*').remove();

  svg.attr('viewBox','0 0 700 320');

  const width = 700;
  const height = 320;

  const margin = {
    top:20,
    right:20,
    bottom:50,
    left:70
  };

  const filteredData = data.filter(d =>
    !isNaN(d.Discount) &&
    !isNaN(d.Profit) &&
    d.Discount <= 0.8
  );

  const x = d3.scaleLinear()
    .domain([0,0.8])
    .range([margin.left,width-margin.right]);

  const y = d3.scaleLinear()
    .domain(d3.extent(filteredData,d=>d.Profit))
    .nice()
    .range([height-margin.bottom,margin.top]);

  // AXIS

  svg.append('g')
    .attr('transform',`translate(0,${height-margin.bottom})`)
    .attr('class','axis')
    .call(
      d3.axisBottom(x)
      .ticks(8)
      .tickFormat(d=>d*100+'%')
    );

  svg.append('g')
    .attr('transform',`translate(${margin.left},0)`)
    .attr('class','axis')
    .call(
      d3.axisLeft(y)
      .ticks(5)
      .tickFormat(d => '$' + d3.format('.2s')(d))
    );

  // ZERO LINE
  svg.append('line')
    .attr('x1', margin.left)
    .attr('x2', width-margin.right)
    .attr('y1', y(0))
    .attr('y2', y(0))
    .attr('stroke', '#475569')
    .attr('stroke-dasharray', '5 5');

    // Garis batas diskon 20%
    svg.append('line')
      .attr('x1', x(0.2))
      .attr('x2', x(0.2))
      .attr('y1', margin.top)
      .attr('y2', height - margin.bottom)
      .attr('stroke', COLORS.yellow)
      .attr('stroke-dasharray', '5 5')
      .attr('stroke-width', 1.5);

    svg.append('text')
      .attr('x', x(0.2) + 6)
      .attr('y', margin.top + 16)
      .attr('fill', COLORS.yellow)
      .style('font-size', '11px')
      .text('Batas kritis 20%');

// POINTS
svg.selectAll('circle')
  .data(filteredData)
  .enter()
  .append('circle')
  .attr('cx', d => x(d.Discount))
  .attr('cy', d => y(d.Profit))
  .attr('r', 3)
  .attr('fill', d =>
    d.Profit < 0
      ? COLORS.red
      : COLORS.green
  )
  .attr('opacity',0.45)

  // HOVER EFFECT
  .on('mouseover', function(event,d){

    d3.select(this)
      .transition()
      .duration(150)
      .attr('r',7)
      .attr('opacity',1)
      .attr('stroke','#facc15')
      .attr('stroke-width',2);

    tooltip
      .transition()
      .duration(150)
      .style('opacity',1);

    tooltip.html(`
      <strong>Category:</strong> ${d.Category}<br>
      <strong>Sub-Category:</strong> ${d['Sub-Category']}<br>
      <strong>Discount:</strong> ${(d.Discount * 100).toFixed(0)}%<br>
      <strong>Profit:</strong> $${d3.format(',')(Math.round(d.Profit))}
    `)
    .style('left', (event.pageX + 14) + 'px')
    .style('top', (event.pageY - 28) + 'px');

  })

  .on('mousemove', function(event){

    tooltip
      .style('left', (event.pageX + 14) + 'px')
      .style('top', (event.pageY - 28) + 'px');

  })

  .on('mouseout', function(){

    d3.select(this)
      .transition()
      .duration(150)
      .attr('r',3)
      .attr('opacity',0.45)
      .attr('stroke','none');

    tooltip
      .transition()
      .duration(150)
      .style('opacity',0);

  });

  // ANNOTATION

  svg.append('text')
    .attr('x', width - 250)
    .attr('y', margin.top + 10)
    .attr('fill', COLORS.red)
    .style('font-size','12px')
    .text('Diskon tinggi → profit cenderung negatif');
}

// TREND CHART
function drawTrendChart(data){
  const svg = d3.select('#trendChart');
  svg.selectAll('*').remove();

  svg.attr('viewBox','0 0 900 320');

  const width = 900;
  const height = 320;

  const margin = {
    top:20,
    right:80,
    bottom:50,
    left:70
  };

  // AMBIL TAHUN
  data.forEach(d => {
    const year = d['Order Date'].split('/')[2];
    d.Year = year;
  });

  // GROUPING
  const yearlyData = d3.rollups(
    data,
    v => ({
      sales: d3.sum(v, d => d.Sales),
      profit: d3.sum(v, d => d.Profit)
    }),
    d => d.Year
  )

  .map(([Year, values]) => ({
    Year,
    Sales: values.sales,
    Profit: values.profit
  }))

  .sort((a,b)=>a.Year-b.Year);

  // SCALE

  const x = d3.scalePoint()
    .domain(yearlyData.map(d => d.Year))
    .range([margin.left, width-margin.right]);

  const y = d3.scaleLinear()
    .domain([
      0,
      d3.max(yearlyData, d => Math.max(d.Sales,d.Profit))
    ])
    .nice()
    .range([height-margin.bottom, margin.top]);

  // AXIS

  svg.append('g')
    .attr('transform',`translate(0,${height-margin.bottom})`)
    .attr('class','axis')
    .call(d3.axisBottom(x));

  svg.append('g')
    .attr('transform',`translate(${margin.left},0)`)
    .attr('class','axis')
    .call(
      d3.axisLeft(y)
        .ticks(5)
        .tickFormat(d => '$' + d3.format('.2s')(d))
    );

  // LINE SALES

  const salesLine = d3.line()
    .x(d => x(d.Year))
    .y(d => y(d.Sales));

  svg.append('path')
    .datum(yearlyData)
    .attr('fill','none')
    .attr('stroke', COLORS.blue)
    .attr('stroke-width',4)
    .attr('d', salesLine);

  // LINE PROFIT

  const profitLine = d3.line()
    .x(d => x(d.Year))
    .y(d => y(d.Profit));

  svg.append('path')
    .datum(yearlyData)
    .attr('fill','none')
    .attr('stroke', COLORS.green)
    .attr('stroke-width',4)
    .attr('d', profitLine);

  // DOT SALES
  svg.selectAll('.sales-dot')
    .data(yearlyData)
    .enter()
    .append('circle')
    .attr('class', 'sales-dot')
    .attr('cx', d => x(d.Year))
    .attr('cy', d => y(d.Sales))
    .attr('r',5)
    .attr('fill', COLORS.blue);

  // DOT PROFIT
  svg.selectAll('.profit-dot')
    .data(yearlyData)
    .enter()
    .append('circle')
    .attr('class', 'profit-dot')
    .attr('cx', d => x(d.Year))
    .attr('cy', d => y(d.Profit))
    .attr('r',5)
    .attr('fill', COLORS.green);

// TOOLTIP
const tooltipLine = d3.select("body")
  .selectAll(".tooltip-line")
  .data([null])
  .join("div")
  .attr("class", "tooltip"); 

  // TOOLTIP DOTS — SALES
  svg.selectAll('.sales-dot')
  .on('mouseover', function(event, d) {
    tooltipLine
      .style('opacity', 1)
      .style('left', (event.pageX + 14) + 'px')
      .style('top', (event.pageY - 28) + 'px')
      .html(`
        <strong>Tahun ${d.Year}</strong><br>
        Sales: $${d3.format(',')(Math.round(d.Sales))}
      `);
  })
  .on('mousemove', function(event) {
    tooltipLine
      .style('left', (event.pageX + 14) + 'px')
      .style('top', (event.pageY - 28) + 'px');
  })
  .on('mouseout', function() {
    tooltipLine.style('opacity', 0);
  });

// TOOLTIP DOTS — PROFIT
  svg.selectAll('.profit-dot')
  .on('mouseover', function(event, d) {
    tooltipLine
      .style('opacity', 1)
      .style('left', (event.pageX + 14) + 'px')
      .style('top', (event.pageY - 28) + 'px')
      .html(`
        <strong>Tahun ${d.Year}</strong><br>
        Profit: $${d3.format(',')(Math.round(d.Profit))}
      `);
  })
  .on('mousemove', function(event) {
    tooltipLine
      .style('left', (event.pageX + 14) + 'px')
      .style('top', (event.pageY - 28) + 'px');
  })
  .on('mouseout', function() {
    tooltipLine.style('opacity', 0);
  });

  // LEGEND
  svg.append('text')
    .attr('x', width - 150)
    .attr('y', 10)
    .attr('fill', COLORS.blue)
    .style('font-size','13px')
    .text('● Sales');

  svg.append('text')
    .attr('x', width - 150)
    .attr('y', 30)
    .attr('fill', COLORS.green)
    .style('font-size','13px')
    .text('● Profit');
}