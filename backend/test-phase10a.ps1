# Sillage - Phase 10a verification. Run from anywhere with the API on :5000.
# Usage:  powershell -ExecutionPolicy Bypass -File .\test-phase10a.ps1

$ErrorActionPreference = 'Stop'
$API = 'http://localhost:5000/api'

function Show($t) { Write-Host "`n=== $t ===" -ForegroundColor Cyan }
function JsonBody($o) { $o | ConvertTo-Json -Depth 6 }
function Try-Fail($name, $block) {
  try { & $block; Write-Host "  UNEXPECTED SUCCESS: $name" -ForegroundColor Red }
  catch {
    $msg = ($_.ErrorDetails.Message | ConvertFrom-Json).message
    Write-Host ("  OK (rejected): {0}" -f $msg) -ForegroundColor Green
  }
}

Show 'Sign in'
$login = JsonBody @{ email='buyer@sillage.in'; password='Buyer12345' }
Invoke-RestMethod -Method Post -Uri "$API/auth/login" -ContentType 'application/json' -Body $login -SessionVariable s | Out-Null
Write-Host '  signed in as buyer@sillage.in'

Show 'Add an address'
$addr = JsonBody @{
  label='Home'; fullName='Test Buyer'; phone='9811111111'
  line1='12 Rajnagar Extension'; city='Ghaziabad'; state='Uttar Pradesh'; pincode='201017'
}
$r = Invoke-RestMethod -Method Post -Uri "$API/addresses" -ContentType 'application/json' -Body $addr -WebSession $s
$addressId = $r.data.addresses[0]._id
Write-Host "  addressId = $addressId   isDefault = $($r.data.addresses[0].isDefault)"

Show 'Build a cart (Saffron Oud 50ml x2 = 11040)'
Invoke-RestMethod -Method Delete -Uri "$API/cart" -WebSession $s | Out-Null
$p = (Invoke-RestMethod "$API/products?q=saffron").data[0]
$add = JsonBody @{ productId=$p._id; sku='ORC-SOUD-050'; quantity=2 }
$cart = (Invoke-RestMethod -Method Post -Uri "$API/cart/items" -ContentType 'application/json' -Body $add -WebSession $s).data
Write-Host "  subtotal=$($cart.subtotal)  shipping=$($cart.shipping)  total=$($cart.total)"

Show 'Coupon: OUD20 (20% off woody, cap 2000)'
$c = (Invoke-RestMethod -Method Post -Uri "$API/cart/coupon" -ContentType 'application/json' -Body (JsonBody @{code='OUD20'}) -WebSession $s).data
Write-Host "  couponDiscount=$($c.couponDiscount)  total=$($c.total)   (expect 2000 cap, total 9040)"

Show 'Coupon rejections'
Try-Fail 'EXPIRED'  { Invoke-RestMethod -Method Post -Uri "$API/cart/coupon" -ContentType 'application/json' -Body (JsonBody @{code='EXPIRED'}) -WebSession $s }
Try-Fail 'NOSUCH'   { Invoke-RestMethod -Method Post -Uri "$API/cart/coupon" -ContentType 'application/json' -Body (JsonBody @{code='NOSUCH'}) -WebSession $s }

Show 'Stock before placing'
$before = ((Invoke-RestMethod "$API/products/$($p.slug)").data.product.variants | Where-Object sku -eq 'ORC-SOUD-050').stock
Write-Host "  ORC-SOUD-050 stock = $before"

Show 'Place a COD order'
$body = JsonBody @{ addressId=$addressId; paymentMethod='cod'; customerNote='Leave with security' }
$order = (Invoke-RestMethod -Method Post -Uri "$API/orders" -ContentType 'application/json' -Body $body -WebSession $s).data.order
Write-Host "  $($order.orderNumber)  status=$($order.status)  payment=$($order.payment.method)/$($order.payment.status)"
$order.amounts | Format-List
Write-Host "  shipment mode = $($order.shipment.mode)   (expect surface)"

Show 'Stock decremented and cart cleared'
$after = ((Invoke-RestMethod "$API/products/$($p.slug)").data.product.variants | Where-Object sku -eq 'ORC-SOUD-050').stock
Write-Host "  stock $before -> $after   (expect -2)"
$emptied = (Invoke-RestMethod "$API/cart" -WebSession $s).data
Write-Host "  cart lines after placement = $($emptied.lines.Count)   (expect 0)"

Show 'Order history'
$list = Invoke-RestMethod "$API/orders" -WebSession $s
Write-Host "  $($list.meta.total) order(s)"
$list.data | Format-Table orderNumber, status, total

Show 'Cancel and verify stock returns'
$cancelled = (Invoke-RestMethod -Method Post -Uri "$API/orders/$($order.orderNumber)/cancel" -ContentType 'application/json' -Body (JsonBody @{reason='Changed my mind'}) -WebSession $s).data.order
Write-Host "  status = $($cancelled.status)"
$restored = ((Invoke-RestMethod "$API/products/$($p.slug)").data.product.variants | Where-Object sku -eq 'ORC-SOUD-050').stock
Write-Host "  stock $after -> $restored   (expect back to $before)"

Show 'Double cancel is rejected (idempotence guard)'
Try-Fail 'second cancel' { Invoke-RestMethod -Method Post -Uri "$API/orders/$($order.orderNumber)/cancel" -ContentType 'application/json' -Body (JsonBody @{reason='again'}) -WebSession $s }

Show 'Empty cart cannot be ordered'
Try-Fail 'empty cart' { Invoke-RestMethod -Method Post -Uri "$API/orders" -ContentType 'application/json' -Body (JsonBody @{ addressId=$addressId; paymentMethod='cod' }) -WebSession $s }

Show 'Razorpay is not enabled yet (501)'
Invoke-RestMethod -Method Post -Uri "$API/cart/items" -ContentType 'application/json' -Body $add -WebSession $s | Out-Null
Try-Fail 'razorpay' { Invoke-RestMethod -Method Post -Uri "$API/orders" -ContentType 'application/json' -Body (JsonBody @{ addressId=$addressId; paymentMethod='razorpay' }) -WebSession $s }
Invoke-RestMethod -Method Delete -Uri "$API/cart" -WebSession $s | Out-Null

Write-Host "`nPhase 10a checks complete.`n" -ForegroundColor Green
