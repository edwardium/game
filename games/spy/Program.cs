using Games.Spy;
using System.Security.Cryptography;

var app = WebApplication.CreateBuilder(args).Build();
var rooms = new Dictionary<string, Room>();
app.UseDefaultFiles();
app.UseStaticFiles();
app.MapPost("/rooms", (Input input) => {
    lock (rooms) {
        string code;
        do { code = RandomNumberGenerator.GetInt32(100000,1000000).ToString(); } while (rooms.ContainsKey(code));
        var room = new Room(input.Settings ?? new(),input.Library,input.Television);
        var ticket = room.Join(input, code);
        rooms.Add(code, room);
        return ticket;
    }
});
app.Use(async (ctx, next) => {
    ctx.Response.Headers.CacheControl = "no-store";
    try { await next(); }
    catch (InvalidOperationException e) { ctx.Response.StatusCode = 400; await ctx.Response.WriteAsync(e.Message); }
});
IResult Access(string code, Func<Room,object> operation) {
    Room? room;
    lock (rooms) rooms.TryGetValue(code, out room);
    if (room is null) return Results.NotFound("اتاق پیدا نشد");
    lock (room) {
        room.Tick();
        return Results.Json(operation(room));
    }
}
app.MapPost("/rooms/{code}/join", (string code, Input input) => Access(code, r => r.Join(input, code)));
app.MapPost("/rooms/{code}/reserve", (string code, Input input) => Access(code,r=>r.Reserve(input)));
app.MapGet("/rooms/{code}/avatars", (string code) => Access(code,r=>r.Occupied()));
app.MapGet("/packs", ()=>Room.DefaultPacks);
app.MapGet("/rooms/{code}/display", (string code) => Access(code, r => r.View(null)));
app.MapGet("/rooms/{code}", (string code, HttpContext ctx) => Access(code, r => r.View(r.Member(ctx))));
app.MapPost("/rooms/{code}/play", (string code, HttpContext ctx, Input input) => Access(code, r => r.Play(r.Member(ctx),input)));
app.MapGet("/join-origin", (HttpRequest req) => {
    var host = req.Host.Host;
    if(host is "localhost" or "127.0.0.1" or "::1"){
        var wifi = System.Net.NetworkInformation.NetworkInterface.GetAllNetworkInterfaces()
            .Where(n=>n.OperationalStatus==System.Net.NetworkInformation.OperationalStatus.Up && n.NetworkInterfaceType==System.Net.NetworkInformation.NetworkInterfaceType.Wireless80211)
            .SelectMany(n=>n.GetIPProperties().UnicastAddresses).FirstOrDefault(a=>a.Address.AddressFamily==System.Net.Sockets.AddressFamily.InterNetwork);
        if(wifi!=null) host=wifi.Address.ToString();
    }
    return Results.Json(new {origin=req.Scheme+"://"+new HostString(host,req.Host.Port??(req.IsHttps?443:80)).Value});
});
app.Run();


record Input(string? Name, string? Action, Guid? Target, string? Guess, int Round = 0,
    int Avatar = 0, int Color = 0, bool Director = false, Settings? Settings = null, Dictionary<string,string[]>? Library=null, string? Reservation=null, bool Television=false);
record Settings {
    public string Mode { get; init; } = "classic";
    public string Talk { get; init; } = "free";
    public string[] Packs { get; init; } = {"places"};
    public int Capacity { get; init; } = 12;
    public int Spies { get; init; } = 1;
    public int Rounds { get; init; } = 3;
    public int Seconds { get; init; } = 120;
    public bool Voting { get; init; } = true;
    public bool Quick { get; init; }
    public bool Guess { get; init; }
    public bool Chance { get; init; } = true;
    public bool Category { get; init; }
    public bool Allies { get; init; }
    public bool RevealOut { get; init; }
    public bool Meeting { get; init; }
    public int VotePoints { get; init; } = 100;
    public int QuickPoints { get; init; } = 250;
    public int GuessPoints { get; init; } = 300;
    public int SurvivalPoints { get; init; } = 200;
}
class Player {
    public Guid Id { get; } = Guid.NewGuid();
    public string Name { get; init; } = "";
    public int Avatar, Color, Score;
    public bool Director, Ready, Out;
}
class Room {
    public static readonly Dictionary<string,string[]> DefaultPacks = new() {
        ["places"]=new[]{"سینما|تئاتر","ایستگاه قطار|فرودگاه","موزه|گالری","پارک|باغ","مدرسه|دانشگاه","کتابخانه|کتاب‌فروشی"},
        ["food"]=new[]{"پیتزا|لازانیا","قهوه|چای","بستنی|فالوده","آش|سوپ","کباب|جوجه","گیلاس|آلبالو"},
        ["cinema"]=new[]{"دوبلور|گوینده","کارگردان|تهیه‌کننده","انیمیشن|کارتون","فیلمنامه|نمایشنامه","پشت صحنه|آزمون بازیگری"},
        ["iran"]=new[]{"نوروز|یلدا","تخت جمشید|پاسارگاد","گز|سوهان","قالی|گلیم","فال حافظ|شاهنامه‌خوانی"},
        ["adult"]=new[]{"قرار ناشناس|خواستگاری","کراش قدیمی|عشق اول","بوسهٔ اول|قرار اول","پیام نیمه‌شب|تماس نیمه‌شب","رابطهٔ پنهانی|عشق ممنوع","ماه عسل|سالگرد ازدواج","اعتراف عاشقانه|نامهٔ عاشقانه","رابطهٔ از راه دور|قرار آنلاین","دلبری|لاس زدن","مهمانی مجردی|جشن عروسی","جواب رد|جدایی","حسادت عشقی|رقیب عشقی"},
        ["nightlife"]=new[]{"کوکتل|موکتل","بار هتل|کافهٔ شبانه","شراب قرمز|شراب سفید","دی‌جی|خوانندهٔ کلاب","جشن طلاق|مهمانی مجردی","قرار دو نفره|قرار گروهی","رقص دونفره|رقص گروهی","خماری|شب‌بیداری"},
        ["sports"]=new[]{"فوتبال|فوتسال","والیبال|بسکتبال","تنیس|بدمینتون","شنا|شیرجه","شطرنج|داما","اسکی|اسکیت"}
    };
    Settings cfg;
    Dictionary<string,string[]> library;
    readonly bool television;
    readonly Dictionary<string,(int Avatar,DateTimeOffset Expiry)> holds=new();
    bool finalVote;
    Player? controller;
    bool IsHost(Player? p)=>p!=null && (p==host || p==controller);
    public int[] Occupied(){
        foreach(var k in holds.Where(h=>h.Value.Expiry<=Now).Select(h=>h.Key).ToArray())holds.Remove(k);
        return Players.Select(p=>p.Avatar).Concat(holds.Values.Select(h=>h.Avatar)).Distinct().ToArray();
    }
    public object Reserve(Input i){
        var occupied=Occupied();
        var key=i.Reservation??"";
        var owned=holds.TryGetValue(key,out var old);
        Require(phase=="lobby" && i.Avatar is >=0 and <30 && (owned && old.Avatar==i.Avatar || !occupied.Contains(i.Avatar)),"این آواتار در دسترس نیست");
        if(!owned)key=Convert.ToHexString(RandomNumberGenerator.GetBytes(18));
        holds[key]=(i.Avatar,Now.AddSeconds(35));return new {reservation=key};
    }
    readonly Dictionary<string,Player> seats=new();
    readonly Dictionary<Guid,Guid> votes=new();
    readonly HashSet<Guid> suspects=new(), quickUsed=new(), requested=new();
    readonly Queue<Player> chances=new();
    readonly List<string> used=new();
    Player? host;
    string phase="lobby", word="", other="", category="", partyRule="";
    int number, turn;
    DateTimeOffset until, roundEnd;
    bool voted, meetingUsed;
    TimeSpan remaining;
    static DateTimeOffset Now=>DateTimeOffset.UtcNow;
    Player[] Players=>seats.Values.Where(x=>!x.Director).ToArray();
    Player[] Active=>Players.Where(x=>!x.Out).ToArray();
    bool Spy(Player p)=>suspects.Contains(p.Id);
    static void Require(bool ok,string error){if(!ok) throw new InvalidOperationException(error);}
    public Room(Settings settings,Dictionary<string,string[]>? edits,bool tv){
        television=tv;
        library=new(DefaultPacks);
        if(edits!=null){
            Require(edits.Count<=24,"تعداد بسته زیاد است");
            foreach(var (name,entries) in edits){
                Require(name.Length is >0 and <=60 && entries is {Length:>0 and <=300} && entries.All(e=>e!=null && e.Split('|') is var parts && parts.Length==2 && parts.All(w=>!string.IsNullOrWhiteSpace(w) && w.Length<=70)),"هر ردیف بسته باید دو کلمهٔ کوتاه داشته باشد");
                library[name]=entries;
            }
        }
        cfg=settings;
        Require(cfg.Mode is "classic" or "speed" or "undercover" or "survival" or "all" or "party","حالت بازی نامعتبر است");
        Require(cfg.Talk is "free" or "question" or "clue","شیوهٔ گفتگو نامعتبر است");
        Require(cfg.Capacity is >=3 and <=30 && cfg.Spies>=1 && cfg.Spies<=(cfg.Capacity-1)/2,"تعداد جاسوس باید کمتر از نصف ظرفیت باشد");
        Require(cfg.Rounds is 0 or 3 or 5 or 10 && (cfg.Mode=="speed"?cfg.Seconds is >=60 and <=120:cfg.Seconds is >=120 and <=1200),"زمان یا تعداد دور نامعتبر است");
        Require(cfg.Packs is {Length:>0} && cfg.Packs.All(library.ContainsKey),"حداقل یک بسته انتخاب کنید");
        Require(new[]{cfg.VotePoints,cfg.QuickPoints,cfg.GuessPoints,cfg.SurvivalPoints}.All(n=>n is >=0 and <=1000),"امتیاز باید بین صفر و هزار باشد");
    }
    public object Join(Input i,string code){
        var name=i.Name?.Trim()??"";
        Require(phase=="lobby" && Players.Length<cfg.Capacity,"ورود به این اتاق بسته است");
        Require(name.Length is >0 and <=24 && seats.Values.All(p=>p.Name!=name),"یک نام یکتا بین ۱ تا ۲۴ نویسه بنویسید");
        Require(i.Avatar is >=0 and <30 && i.Color is >=0 and <6,"ظاهر بازیکن معتبر نیست");
        var p=new Player{Name=name,Avatar=i.Avatar,Color=i.Color,Director=host==null && i.Director};
        if(!p.Director){
            var occupied=Occupied();
            bool mine=i.Reservation!=null && holds.TryGetValue(i.Reservation,out var hold) && hold.Avatar==i.Avatar;
            Require(mine || !occupied.Contains(i.Avatar),"این آواتار انتخاب شده است؛ یکی دیگر بردارید");
            if(mine)holds.Remove(i.Reservation!);
            if(television && controller==null)controller=p;
        }
        var token=Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
        seats.Add(token,p);host??=p;
        return new {code,token};
    }
    public Player Member(HttpContext ctx)=>seats.TryGetValue(ctx.Request.Headers["X-Seat"].ToString(),out var p)?p:throw new InvalidOperationException("نشست بازیکن معتبر نیست");
    bool CanStart=>Players.Length>=Math.Max(3,2*cfg.Spies+1) && Players.All(x=>x.Ready) && (cfg.Rounds==0 || number<cfg.Rounds);
    Player? Speaker=>cfg.Talk=="free" || Active.Length==0?null:Active[turn%Active.Length];
    public object View(Player? p){
        bool playing=p!=null && !p.Director;
        bool spy=playing && Spy(p!);
        return new {
            phase,number,until,id=p?.Id,host=IsHost(p),television,finalVote,director=p?.Director,display=p==null,
            settings=cfg,canStart=CanStart,voted,submitted=p!=null && votes.ContainsKey(p.Id),
            speaker=Speaker?.Id,partyRule,readyCount=Players.Count(x=>x.Ready),votesCount=votes.Count,
            meetingUsed,requested=p!=null && requested.Contains(p.Id),
            canQuick=phase=="live" && playing && !p!.Out && !spy && cfg.Quick && !quickUsed.Contains(p.Id),
            canGuess=playing && ((phase=="chance" && chances.Peek()==p) || (phase=="live" && spy && !p!.Out && (cfg.Guess || cfg.Mode=="all"))),
            card=(phase=="reveal" || phase=="live") && playing? new {isSpy=spy,word=spy?(cfg.Mode=="undercover"?other:null):word,category=spy && cfg.Category?category:null,allies=spy && cfg.Allies?Players.Where(x=>x!=p && Spy(x)).Select(x=>x.Name).ToArray():null}:null,
            result=phase=="result"?new RoundResult(word,suspects.ToArray()):null,
            players=Players.Select(x=>new{x.Id,x.Name,avatar=x.Avatar,color=x.Color,ready=x.Ready,eliminated=x.Out,role=x.Out && cfg.RevealOut?(Spy(x)?"جاسوس":"شهروند"):null,score=phase=="result"?x.Score:(int?)null}).ToArray()
        };
    }
    void Start(){
        Require(CanStart,"تعداد یا آمادگی بازیکنان کافی نیست یا جلسه پایان یافته است");
        var pool=cfg.Packs.Distinct().SelectMany(k=>library[k].Select(pair=>(k,pair))).ToArray();
        var choices=pool.Where(x=>!used.Contains(x.pair)).ToArray();
        if(choices.Length==0){used.Clear();choices=pool;}
        var pick=choices[RandomNumberGenerator.GetInt32(choices.Length)];
        used.Add(pick.pair); category=pick.k;
        var pair=pick.pair.Split('|');word=pair[0];other=pair[1];
        var ids=Players.Select(x=>x.Id).ToArray();
        var round=ClassicRound.Deal(ids,cfg.Spies,word);
        suspects.Clear();foreach(var id in ids.Where(id=>cfg.Mode=="all" || round.ReadCard(id).IsSpy))suspects.Add(id);
        foreach(var x in Players)x.Out=false;
        chances.Clear();votes.Clear();requested.Clear();quickUsed.Clear();voted=false;meetingUsed=false;turn=0;
        string[] rules={"پاسخ‌ها فقط سه کلمه باشند","در سؤال‌ها اسم مکان نگویید","هر سرنخ باید یک صفت باشد"};
        partyRule=cfg.Mode=="party"?rules[RandomNumberGenerator.GetInt32(rules.Length)]:"";
        finalVote=false;number++;phase="count";until=Now.AddSeconds(10);
    }
    public object Play(Player p,Input i){
        Require(i.Round==number,"وضعیت دور تغییر کرده است");
        bool active=!p.Director && !p.Out;
        switch(i.Action){
        case "ready" when !p.Director && phase=="lobby":p.Ready=true;break;
        case "settings" when IsHost(p) && phase=="lobby":
            var edited=new Room(i.Settings??cfg,i.Library,television);
            Require(Players.Length<=edited.cfg.Capacity,"ظرفیت از تعداد بازیکنان کمتر است");
            cfg=edited.cfg;library=edited.library;break;
        case "start" when IsHost(p) && phase is "lobby" or "result":Start();break;
        case "turn" when phase=="live" && Speaker!=null && (IsHost(p) || p==Speaker):turn++;break;
        case "meeting" when phase=="live" && active && cfg.Meeting && !meetingUsed:
            requested.Add(p.Id);
            if(requested.Count>Active.Length/2){remaining=roundEnd-Now;phase="meeting";until=Now.AddSeconds(30);meetingUsed=true;}
            break;
        case "poll" when phase=="live" && IsHost(p) && cfg.Voting :
            BeginFinalVote(byHost:true);break;
        case "vote" when phase=="vote" && active:
            Require(i.Target==null || Active.Any(x=>x!=p && x.Id==i.Target),"بازیکن دیگری انتخاب کنید");
            Require(votes.TryAdd(p.Id,i.Target??Guid.Empty),"رأی ثبت شده است");
            if(votes.Count==Active.Length)Resolve();break;
        case "quick" when phase=="live" && active && !Spy(p) && cfg.Quick && !quickUsed.Contains(p.Id):
            var target=Active.FirstOrDefault(x=>x.Id==i.Target && x!=p);
            Require(target!=null,"هدف نامعتبر است");quickUsed.Add(p.Id);
            if(Spy(target!)){p.Score+=cfg.QuickPoints;Eliminate(target!);}else Eliminate(p);
            Continue();break;
        case "guess" when (phase=="chance" && chances.Peek()==p) || (phase=="live" && active && Spy(p) && (cfg.Guess || cfg.Mode=="all")):
            Require(!string.IsNullOrWhiteSpace(i.Guess),"حدس خود را بنویسید");
            if(i.Guess!.Trim()==word)p.Score+=cfg.GuessPoints;
            if(phase=="chance")chances.Dequeue();p.Out=true;Continue();break;
        default:throw new InvalidOperationException("این حرکت اکنون مجاز نیست");
        }
        Tick();return View(p);
    }
    void Eliminate(Player p){if(p.Out)return;p.Out=true;if(Spy(p) && cfg.Chance)chances.Enqueue(p);}
    void BeginFinalVote(bool byHost){
        voted=byHost;finalVote=true;votes.Clear();
        phase="vote";until=Now.AddSeconds(30);
    }
    void Resolve(){
        var electorate=Active;
        foreach(var p in electorate.Where(p=>votes.TryGetValue(p.Id,out var id) && id!=Guid.Empty)){
            if(suspects.Contains(votes[p.Id]))p.Score+=cfg.VotePoints;else Eliminate(p);
        }
        foreach(var p in electorate.Where(x=>votes.Values.Count(id=>id==x.Id)>electorate.Length/2 && Spy(x)))Eliminate(p);
        Continue();
    }
    void Continue(){
        if(chances.Count>0){phase="chance";until=Now.AddSeconds(30);return;}
        phase="live";until=roundEnd;
        if(finalVote || !Active.Any(Spy) || (cfg.Mode!="all" && Active.All(Spy)))Finish();
    }
    void Finish(){foreach(var p in Active.Where(Spy))p.Score+=cfg.SurvivalPoints;phase="result";}
    public void Tick(){
        while(phase!="lobby" && phase!="result" && Now>=until){
            switch(phase){
            case "count":phase="reveal";until=until.AddSeconds(5);break;
            case "reveal":phase="live";until=roundEnd=until.AddSeconds(cfg.Seconds);break;
            case "meeting":phase="live";until=roundEnd=until.Add(remaining);break;
            case "vote":Resolve();break;
            case "chance":chances.Dequeue();Continue();break;
            case "live":
                if(cfg.Voting && !finalVote)BeginFinalVote(byHost:false);
                else Finish();
                break;
            }
        }
    }
}

