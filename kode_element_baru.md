<!-- kode claim button  -->
<form method="POST" action="">
  <input type="hidden" name="key" value="acbc56c14340d44104f368d3330eb135">

  <button
    type="submit"
    name="games_sbor"
    value="1"
    class="btn btn2 btn-success merc">
    COLLECT
  </button>
</form>

penjelasan :
COLLECT → tombol claim hasil mining

name="games_sbor" → trigger backend PHP

value="1" → ID mine

Class merc → dipakai JS untuk efek blink saat penuh

<!-- function tombol worker -->
<form class="worker-form">
  <input type="hidden" name="type" value="1">
  <input type="hidden" name="key" value="acbc56c14340d44104f368d3330eb135">

  <button
    type="submit"
    class="zoom btn btn2 btn-success worker-buy"
    data-p="p4"
    data-price="40">

    <img src="load/img/coin.png" style="height:30px; vertical-align:middle">
    40
  </button>
</form>

<!-- semua variasi worker  -->
<!-- Dragon -->
<button class="worker-buy" data-p="p2"  data-price="20">20</button>

<!-- Hawk -->
<button class="worker-buy" data-p="p3"  data-price="30">30</button>

<!-- Killer -->
<button class="worker-buy" data-p="p4"  data-price="40">40</button>

<!-- Pugilist -->
<button class="worker-buy" data-p="p5"  data-price="50">50</button>

<!-- Romeo -->
<button class="worker-buy" data-p="p6"  data-price="75">75</button>

<!-- Shooter -->
<button class="worker-buy" data-p="p7"  data-price="100">100</button>

<!-- Warrior -->
<button class="worker-buy" data-p="p8"  data-price="150">150</button>

<!-- Casanova -->
<button class="worker-buy" data-p="p9"  data-price="200">200</button>

<!-- Chieftain -->
<button class="worker-buy" data-p="p10" data-price="250">250</button>

<!-- Detector -->
<button class="worker-buy" data-p="p11" data-price="500">500</button>

<!-- Beast -->
<button class="worker-buy" data-p="p12" data-price="1000">1000</button>


<!-- function universal -->
<script>
document.addEventListener("DOMContentLoaded", function () {

  document.querySelectorAll(".worker-form").forEach(form => {
    form.addEventListener("submit", function (e) {
      e.preventDefault();

      const btn   = form.querySelector(".worker-buy");
      const p     = btn.dataset.p;
      const price = btn.dataset.price;
      const type  = form.querySelector('[name="type"]').value;
      const key   = form.querySelector('[name="key"]').value;

      console.log("BUY WORKER:", {
        worker: p,
        price: price,
        type: type,
        key: key
      });

      // TODO:
      // fetch / ajax / submit manual ke backend
      // atau simulasi beli
    });
  });

});
</script>

penjelasan
name="person_buy" → aksi beli worker

value="true" → konfirmasi pembelian

p="p2" → ID worker

20 → harga worker (coin)

<!-- BUY WORKER (TERKUNCI / BELUM BISA DIBELI) -->
<button
  class="zoom btn btn2 btn-success"
  type="button"
  style="opacity:0.6; font-size:12px">
  <i class="fa-solid fa-check"></i>
</button>

penjelasan :
type="button" ❌ (bukan submit)

Tidak ada name="person_buy"

Biasanya worker sudah dimiliki / belum unlock

<!-- BONUS WORKER (BELI VIA BONUS) -->
<a href="?pages=games&sub_bonus=1&p=p4&type=1&key=...">
  <img class="zoom imgs" src="games/img/person/bonus.png">
</a>

penjelasan :
📌 Ini bukan form POST

Aksi via GET

Biasanya unlock pakai syarat tertentu

ringkasan :
| Fungsi     | Identifier                     |
| ---------- | ------------------------------ |
| Claim      | `name="games_sbor"`            |
| Buy worker | `name="person_buy"`            |
| Harga      | isi tombol (`20`, `50`, `100`) |
| Worker ID  | `p="pX"`                       |
| Locked     | `type="button"`                |

<!-- jumlah workers tambang pertama -->
<div class="mine">
  <img src="games/img/mine/1.png" class="mine-img">

  <div class="mine-workers">
    <img src="games/img/person/1.png" style="height:20px">
    <span class="worker-count">18</span>
  </div>
</div>

<!-- jumlah workers tambang kedua -->
<div class="mine locked">
  <img src="games/img/mine/2.png" class="mine-img">

  <div class="mine-workers">
    <img src="games/img/person/1.png" style="height:20px">
    <span class="worker-count">0</span>
  </div>
</div>

<!-- jumlah workers tambang ketiga -->
<div class="mine locked">
  <img src="games/img/mine/3.png" class="mine-img">

  <div class="mine-workers">
    <img src="games/img/person/1.png" style="height:20px">
    <span class="worker-count">0</span>
  </div>
</div>

<!-- jumlah workers tambang keempat -->
<div class="mine locked">
  <img src="games/img/mine/4.png" class="mine-img">

  <div class="mine-workers">
    <img src="games/img/person/1.png" style="height:20px">
    <span class="worker-count">0</span>
  </div>
</div>

<!-- jumlah workers tambang kelima -->
<div class="mine locked">
  <img src="games/img/mine/5.png" class="mine-img">

  <div class="mine-workers">
    <img src="games/img/person/1.png" style="height:20px">
    <span class="worker-count">0</span>
  </div>
</div>
