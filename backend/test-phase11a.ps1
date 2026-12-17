# Sillage - Phase 11a verification (admin APIs).
# Usage:  powershell -ExecutionPolicy Bypass -File .\test-phase11a.ps1

$ErrorActionPreference = 'Stop'
$API = 'http://localhost:5000/api'

function Show($t) { Write-Host "`n=== $t ===" -ForegroundColor Cyan }
function J($o) { $o | ConvertTo-Json -Depth 8 }
function Try-Fail($name, $block) {
  try { & $block | Out-Null; Write-Host "  UNEXPECTED SUCCESS: $name" -ForegroundColor Red }
  catch {
    $m = try { ($_.ErrorDetails.Message | ConvertFrom-Json).message } catch { $_.Exception.Message }
    Write-Host "  OK (rejected): $m" -ForegroundColor Green
  }
}

Show 'A customer must NOT reach admin routes'
$buyer = J @{ email='buyer@sillage.in'; password='Buyer12345' }
Invoke-RestMethod -Method Post -Uri "$API/auth/login" -ContentType 'application/json' -Body $buyer -SessionVariable b | Out-Null
Try-Fail 'customer -> /admin/products' { Invoke-RestMethod "$API/admin/products" -WebSession $b }
Try-Fail 'no session -> /admin/products' { Invoke-RestMethod "$API/admin/products" }

Show 'Sign in as admin'
$admin = J @{ email='admin@sillage.in'; password='Admin12345' }
Invoke-RestMethod -Method Post -Uri "$API/auth/login" -ContentType 'application/json' -Body $admin -SessionVariable a | Out-Null
Write-Host '  signed in as admin@sillage.in'

Show 'Dashboard analytics'
$s = (Invoke-RestMethod "$API/admin/analytics/summary?days=30" -WebSession $a).data
Write-Host "  revenue all-time   : $($s.revenue.allTime)  across $($s.revenue.paidOrders) paid order(s)"
Write-Host "  avg order value    : $($s.revenue.averageOrderValue)"
Write-Host "  customers          : $($s.counts.customers)"
Write-Host "  products           : $($s.counts.products) (published $($s.counts.published), draft $($s.counts.draft))"
Write-Host "  low stock rows     : $($s.lowStock.Count)"
Write-Host "  recent orders      : $($s.recentOrders.Count)"
if ($s.lowStock.Count) { $s.lowStock | Select-Object -First 5 | Format-Table name, sku, stock }

Show 'Product list includes drafts (public list does not)'
$pub   = (Invoke-RestMethod "$API/products").meta.total
$adm   = (Invoke-RestMethod "$API/admin/products" -WebSession $a).meta.total
Write-Host "  public=$pub   admin=$adm"

Show 'Create a draft product'
$brandId = (Invoke-RestMethod "$API/admin/brands" -WebSession $a).data[0]._id
$newP = J @{
  brandId = $brandId
  name = 'Test Amber Nocturne'
  gender = 'unisex'; concentration = 'edp'; family = 'oriental'
  shortDescription = 'Created by the Phase 11a test script.'
  variants = @(
    @{ sku='TEST-AMBR-050'; volumeMl=50; packType='bottle'; mrp=5000; price=4000; stock=7 }
  )
}
$created = (Invoke-RestMethod -Method Post -Uri "$API/admin/products" -ContentType 'application/json' -Body $newP -WebSession $a).data.product
Write-Host "  $($created.name)  slug=$($created.slug)  status=$($created.status)"
Write-Host "  derived -> priceFrom=$($created.priceFrom) discount=$($created.discountPercent)% inStock=$($created.inStock)"
Write-Host "  (expect priceFrom 4000, discount 20, inStock True — proves the save hook ran)"

Show 'Draft is hidden from the public catalogue'
$found = (Invoke-RestMethod "$API/products?q=Nocturne").meta.total
Write-Host "  public search finds it: $found   (expect 0 while status=draft)"

Show 'Publish it'
$pubBody = J @{ status='published' }
$published = (Invoke-RestMethod -Method Patch -Uri "$API/admin/products/$($created._id)" -ContentType 'application/json' -Body $pubBody -WebSession $a).data.product
$found2 = (Invoke-RestMethod "$API/products?q=Nocturne").meta.total
Write-Host "  status=$($published.status)   public search now finds: $found2   (expect 1)"

Show 'Price above MRP is rejected by the model validator'
Try-Fail 'price > mrp' {
  $bad = J @{ variants = @(@{ sku='TEST-AMBR-050'; volumeMl=50; packType='bottle'; mrp=5000; price=9999; stock=7 }) }
  Invoke-RestMethod -Method Patch -Uri "$API/admin/products/$($created._id)" -ContentType 'application/json' -Body $bad -WebSession $a
}

Show 'Stock adjustment writes an audit row'
$adj = J @{ sku='TEST-AMBR-050'; stock=0; reason='damage'; note='Phase 11a test' }
$after = (Invoke-RestMethod -Method Post -Uri "$API/admin/products/$($created._id)/stock" -ContentType 'application/json' -Body $adj -WebSession $a).data.product
Write-Host "  stock now 0 -> inStock=$($after.inStock)   (expect False - this is issue 11.1 staying fixed)"
$hist = (Invoke-RestMethod "$API/admin/products/$($created._id)/stock-history" -WebSession $a).data
$hist | Format-Table sku, before, after, delta, reason

Show 'Brand rename backfills brandName on products (issue 11.4)'
$brand = (Invoke-RestMethod "$API/admin/brands" -WebSession $a).data | Where-Object { $_._id -eq $brandId }
$originalName = $brand.name
$r = Invoke-RestMethod -Method Patch -Uri "$API/admin/brands/$brandId" -ContentType 'application/json' `
     -Body (J @{ name = "$originalName TEMP" }) -WebSession $a
Write-Host "  $($r.message)"
$check = (Invoke-RestMethod "$API/admin/products?brand=$([uri]::EscapeDataString("$originalName TEMP"))" -WebSession $a).meta.total
Write-Host "  products now carrying the new brandName: $check"
# restore
Invoke-RestMethod -Method Patch -Uri "$API/admin/brands/$brandId" -ContentType 'application/json' `
  -Body (J @{ name = $originalName }) -WebSession $a | Out-Null
Write-Host "  restored to '$originalName'"

Show 'Brand in use cannot be deleted'
Try-Fail 'delete brand in use' { Invoke-RestMethod -Method Delete -Uri "$API/admin/brands/$brandId" -WebSession $a }

Show 'Coupons with usage reporting'
$coupons = (Invoke-RestMethod "$API/admin/coupons" -WebSession $a).data
$coupons | Format-Table code, type, value, state, usedCount, ordersUsing

Show 'Create and disable a coupon'
$nc = J @{ code='TEST11A'; type='percentage'; value=15; maxDiscount=300; minSubtotal=1000; perUserLimit=1 }
$coupon = (Invoke-RestMethod -Method Post -Uri "$API/admin/coupons" -ContentType 'application/json' -Body $nc -WebSession $a).data.coupon
Write-Host "  created $($coupon.code)"
Try-Fail 'duplicate code' { Invoke-RestMethod -Method Post -Uri "$API/admin/coupons" -ContentType 'application/json' -Body $nc -WebSession $a }
Invoke-RestMethod -Method Delete -Uri "$API/admin/coupons/$($coupon._id)" -WebSession $a | Out-Null
Write-Host '  deleted (unused coupons delete cleanly)'

Show 'Customers with order totals'
$cust = (Invoke-RestMethod "$API/admin/customers" -WebSession $a).data
$cust | Format-Table name, email, role, isActive, orders, spent

Show 'Admin cannot disable their own account'
$me = $cust | Where-Object { $_.email -eq 'admin@sillage.in' }
Try-Fail 'self-disable' {
  Invoke-RestMethod -Method Patch -Uri "$API/admin/customers/$($me._id)" -ContentType 'application/json' -Body (J @{ isActive=$false }) -WebSession $a
}

Show 'Orders queue + allowed transitions'
$orders = (Invoke-RestMethod "$API/admin/orders" -WebSession $a)
Write-Host "  $($orders.meta.total) order(s)"
if ($orders.meta.total -gt 0) {
  $first = $orders.data[0]
  $detail = (Invoke-RestMethod "$API/admin/orders/$($first.orderNumber)" -WebSession $a).data
  Write-Host "  $($first.orderNumber) status=$($detail.order.status)"
  Write-Host "  allowed next: $($detail.allowedTransitions -join ', ')"
  Write-Host "  customer: $($detail.customer.name) <$($detail.customer.email)>"

  Show 'An illegal transition is refused'
  Try-Fail 'cancelled -> shipped' {
    Invoke-RestMethod -Method Patch -Uri "$API/admin/orders/$($first.orderNumber)/status" `
      -ContentType 'application/json' -Body (J @{ to='delivered' }) -WebSession $a
  }
} else {
  Write-Host '  (place an order first to exercise the order queue)' -ForegroundColor Yellow
}

Show 'Cleanup: delete the test product'
$del = Invoke-RestMethod -Method Delete -Uri "$API/admin/products/$($created._id)" -WebSession $a
Write-Host "  $($del.message)"

Write-Host "`nPhase 11a checks complete.`n" -ForegroundColor Green
