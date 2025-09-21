// charts/10. Phân phối Mức chi trả của Khách hàng.js
// LƯU Ý: Biểu đồ này được triển khai theo hình ảnh bạn cung cấp, đó là "Phân phối Lượt mua hàng",
// chứ không phải "Phân phối Mức chi trả của Khách hàng" như tên file Q10.

export default async function render(selector, dataPath, legendSelector) {
    // Kích thước và margins cho biểu đồ
    const margin = { top: 30, right: 30, bottom: 80, left: 80 }; // Điều chỉnh margins
    const width = 1100 - margin.left - margin.right;
    const height = 600 - margin.top - margin.bottom;

    // 1. Tạo SVG container
    d3.select(selector).selectAll("*").remove(); // Xóa mọi SVG cũ
    const svg = d3.select(selector)
        .append("svg")
        .attr("width", width + margin.left + margin.right)
        .attr("height", height + margin.top + margin.bottom)
        .append("g")
        .attr("transform", `translate(${margin.left},${margin.top})`);

    // 2. Tải dữ liệu CSV
    const rawData = await d3.csv(dataPath);

    // 3. Xử lý dữ liệu: Tính số lượt mua của mỗi khách hàng và đếm khách hàng theo lượt mua
    // Bước 1: Đối với mỗi khách hàng, đếm số lượng đơn hàng duy nhất của họ
    const purchasesByCustomer = d3.rollup(rawData,
        v => new Set(v.map(d => d['Mã đơn hàng'])).size, // Đếm số đơn hàng duy nhất của khách hàng
        d => d['Mã khách hàng'] // Nhóm theo 'Mã khách hàng'
    );

    // Bước 2: Đếm số lượng khách hàng cho mỗi số lượt mua
    // Ví dụ: có 4863 khách hàng mua 1 lần, 1200 khách hàng mua 2 lần, v.v.
    const customerCountsByPurchase = d3.rollup(Array.from(purchasesByCustomer.values()),
        v => v.length, // Đếm số khách hàng
        d => d // Nhóm theo số lượt mua (ví dụ: 1, 2, 3...)
    );

    let chartData = Array.from(customerCountsByPurchase, ([purchaseCount, customerCount]) => ({
        purchaseCount: purchaseCount,
        customerCount: customerCount
    }));

    // Sắp xếp dữ liệu theo số lượt mua tăng dần
    chartData.sort((a, b) => a.purchaseCount - b.purchaseCount);

    // Lọc bỏ các lượt mua quá ít hoặc quá nhiều để biểu đồ gọn hơn nếu cần (ảnh Tableau đến khoảng 22)
    const maxDisplayedPurchases = 22; // Theo ảnh Tableau
    chartData = chartData.filter(d => d.purchaseCount <= maxDisplayedPurchases);

    // Tạo domain cho trục X (từ 1 đến maxDisplayedPurchases)
    const xDomain = d3.range(1, maxDisplayedPurchases + 1);

    // 4. Định nghĩa Scales (tỷ lệ)
    // Scale cho trục X (số lượt mua)
    const x = d3.scaleBand()
        .domain(xDomain)
        .range([0, width])
        .padding(0.1);

    // Scale cho trục Y (số lượng khách hàng)
    const y = d3.scaleLinear()
        .domain([0, d3.max(chartData, d => d.customerCount) * 1.1]) // Thêm 10% cho khoảng trống
        .range([height, 0]);

    // Màu sắc các cột (màu xanh Tableau)
    const barColor = "#4C78A8";

    // 5. Vẽ trục X
    svg.append("g")
        .attr("class", "x-axis axis")
        .attr("transform", `translate(0,${height})`)
        .call(d3.axisBottom(x)
            .tickSizeOuter(0)
            .tickValues(x.domain().filter(d => d % 1 === 0)) // Đảm bảo chỉ số nguyên được hiển thị
        );
    
    // Thêm nhãn cho trục X
    svg.append("text")
        .attr("class", "x-axis-label")
        .attr("x", width / 2)
        .attr("y", height + margin.bottom / 2)
        .attr("text-anchor", "middle")
        .attr("fill", "black")
        .text("Lượt mua");

    // 6. Vẽ trục Y
    svg.append("g")
        .attr("class", "y-axis axis")
        .call(d3.axisLeft(y)
              .tickSizeOuter(0)
              .tickSizeInner(-width) // Thêm grid lines ngang
              .tickFormat(d3.format(".0s")) // Định dạng đơn giản (ví dụ: 1K, 2K, ...)
              );

    // Thêm nhãn cho trục Y
    svg.append("text")
        .attr("class", "y-axis-label")
        .attr("transform", "rotate(-90)")
        .attr("y", -margin.left + 15)
        .attr("x", -height / 2)
        .attr("text-anchor", "middle")
        .attr("fill", "black")
        .text("Số Khách Hàng");

    // 7. Tạo Tooltip
    const tooltip = d3.select("body").select(".d3-tooltip");

    // 8. Vẽ các cột biểu đồ
    svg.selectAll(".bar")
        .data(chartData, d => d.purchaseCount) // Key function
        .enter()
        .append("rect")
        .attr("class", "bar")
        .attr("x", d => x(d.purchaseCount))
        .attr("y", d => y(d.customerCount))
        .attr("width", x.bandwidth())
        .attr("height", d => height - y(d.customerCount))
        .attr("fill", barColor)
        .on("mouseover", function(event, d) {
            d3.select(this).attr("opacity", 0.7);
            tooltip.transition().duration(200).style("opacity", .9);
            tooltip.html(`
                <b>Đã mua ${d.purchaseCount} lần</b><br>
                <b>Số lượng KH:</b> ${d3.format(",.0f")(d.customerCount)}
            `)
            .style("left", (event.pageX + 10) + "px")
            .style("top", (event.pageY - 28) + "px");
        })
        .on("mouseout", function(event, d) {
            d3.select(this).attr("opacity", 1);
            tooltip.transition().duration(500).style("opacity", 0);
        });
    
    // 9. Cập nhật chú thích (legend)
    d3.select(legendSelector).html(`
        <h3>Chú thích</h3>
        <p>Biểu đồ hiển thị sự phân phối <strong>Lượt mua hàng</strong> của khách hàng.</p>
        <p>Mỗi cột biểu thị số lượng khách hàng đã thực hiện một số lượt mua nhất định.</p>
        <p>Trục X hiển thị số lượt mua, trục Y hiển thị số lượng khách hàng.</p>
    `);
}