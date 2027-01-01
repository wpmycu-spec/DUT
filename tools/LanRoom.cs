// C# 5 / .NET Framework. No HTTP.sys reservation, router configuration, accounts or logs.
// Build with build_lan.ps1. The test build has no LAN entry point and binds only to 127.0.0.1.
using System;
using System.Collections.Generic;
using System.Diagnostics;
#if !LAN_HEADLESS
using System.Drawing;
#endif
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
#if !LAN_HEADLESS
using System.Windows.Forms;
#endif

namespace LingShuiWalk
{
    internal sealed class AddressChoice
    {
        internal readonly IPAddress IP, Mask;
        private readonly string label;

        private AddressChoice(IPAddress ip, IPAddress mask, string label)
        {
            this.IP = ip; this.Mask = mask; this.label = label;
        }

        public override string ToString() { return label; }
        internal bool Local { get { return IP.Equals(IPAddress.Loopback); } }
        internal static AddressChoice Loopback()
        {
            return new AddressChoice(IPAddress.Loopback, IPAddress.Broadcast, "仅本机体验  ·  127.0.0.1");
        }

        private static bool IsPrivate(IPAddress address)
        {
            if (address == null || address.AddressFamily != AddressFamily.InterNetwork) return false;
            byte[] b = address.GetAddressBytes();
            return b[0] == 10 || (b[0] == 192 && b[1] == 168)
                || (b[0] == 172 && b[1] >= 16 && b[1] <= 31);
        }

        internal bool Accepts(IPAddress remote)
        {
            if (Local) return IPAddress.Loopback.Equals(remote);
            if (!IsPrivate(remote) || !IsPrivate(IP) || Mask == null) return false;
            byte[] a = IP.GetAddressBytes(), b = remote.GetAddressBytes(), m = Mask.GetAddressBytes();
            if (m[0] != 255) return false;
            for (int i = 0; i < 4; i++) if ((a[i] & m[i]) != (b[i] & m[i])) return false;
            return true;
        }

#if !LAN_TEST
        internal static List<AddressChoice> ReadLocalChoices()
        {
            List<AddressChoice> choices = new List<AddressChoice> { Loopback() };
            // Interface addresses are read locally. No discovery packets are sent.
            foreach (NetworkInterface adapter in NetworkInterface.GetAllNetworkInterfaces())
            {
                if (adapter.OperationalStatus != OperationalStatus.Up ||
                    (adapter.NetworkInterfaceType != NetworkInterfaceType.Ethernet &&
                     adapter.NetworkInterfaceType != NetworkInterfaceType.Wireless80211 &&
                     adapter.NetworkInterfaceType != NetworkInterfaceType.GigabitEthernet &&
                     adapter.NetworkInterfaceType != NetworkInterfaceType.FastEthernetT)) continue;
                try
                {
                    foreach (UnicastIPAddressInformation local in adapter.GetIPProperties().UnicastAddresses)
                    {
                        if (!IsPrivate(local.Address) || local.IPv4Mask == null ||
                            local.IPv4Mask.GetAddressBytes()[0] != 255 ||
                            choices.Any(c => c.IP.Equals(local.Address))) continue;
                        string label = adapter.Name + "  ·  " + local.Address.ToString();
                        choices.Add(new AddressChoice(local.Address, local.IPv4Mask, label));
                    }
                }
                catch (NetworkInformationException) { /* Adapter went away while the list was open. */ }
            }
            return choices;
        }
#endif
    }

    // Closed schema, no object deserialization. Strings and finite numbers are the only values.
    // Clients post {name,color,room,x,y,z,yaw,action,title,extra?,look?}. 'id' comes from the event URL.
    internal static class Pose
    {
        private static readonly CultureInfo Invariant = CultureInfo.InvariantCulture;
        private const string Quoted = @"""(?:[^""\\\x00-\x1f]|\\(?:[""\\/bfnrt]|u[0-9a-fA-F]{4}))*""";
        private const string Number = @"-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?";
        private static readonly Regex Pair = new Regex(
            @"\G\s*""([a-z]+)""\s*:\s*(" + Quoted + "|" + Number + @")\s*([,}])",
            RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(100));
        private static readonly string[] Rooms = {
            "", "read", "lingread", "lab", "canteen", "five", "museum", "shuiyi", "future", "seven"
        };
        private static readonly Dictionary<string,int> Centers = new Dictionary<string,int> {
            { "class",5200 }, { "class_two",5200 }, { "class_z1",5200 }, { "class_z2",5200 },
            { "class_grad",5200 }, { "haiyu",6000 }, { "westfood",6100 }, { "westfood2",6200 },
            { "fivebase",6400 }, { "five2",6500 }, { "five3",6600 }
        };
        private static readonly string[] Actions = {
            "idle","walk","run","bike","crouch","jump","wave","heart","sit","cheer","photo"
        };

        private static string StringValue(string token, bool chat=false)
        {
            if (token.Length < 2 || token[0] != '"') return null;
            StringBuilder builder = new StringBuilder();
            for (int i=1; i<token.Length-1; i++)
            {
                char c = token[i];
                if (c == '\\')
                {
                    if (token[i+1] == 'u')
                    {
                        c = (char)int.Parse(token.Substring(i+2,4), NumberStyles.HexNumber, Invariant);
                        i += 5;
                    }
                    else if (token[i+1] == '/' || (chat && (token[i+1]=='"' || token[i+1]=='\\'))) c=token[++i];
                    else return null;
                }
                if ((chat ? "<>" : "<>\"\\'&").IndexOf(c) >= 0 || char.IsControl(c)) return null;
                builder.Append(c);
            }
            string p = builder.ToString().Trim();
            int count=0;
            bool visible=false;
            for (int i=0; i<p.Length; i++)
            {
                if (char.IsSurrogate(p[i]) && !char.IsSurrogatePair(p, i)) return null;
                UnicodeCategory cc = CharUnicodeInfo.GetUnicodeCategory(p,i);
                if ((cc==UnicodeCategory.Format && !(chat && p[i]=='\u200d')) ||
                    cc==UnicodeCategory.LineSeparator || cc==UnicodeCategory.ParagraphSeparator) return null;
                if (!char.IsWhiteSpace(p,i) && cc!=UnicodeCategory.Format && cc!=UnicodeCategory.NonSpacingMark &&
                    cc!=UnicodeCategory.SpacingCombiningMark && cc!=UnicodeCategory.EnclosingMark) visible=true;
                if (char.IsHighSurrogate(p[i])) i++;
                count++;
            }
            if(chat && (!visible || count>120)) return null;
            return p;
        }

        internal static string ParseChat(string body)
        {
            string json=body.Trim();
            if(json.Length<2 || json[0]!='{') return null;
            Match m=Pair.Match(json,1);
            if(!m.Success || 1+m.Length!=json.Length || m.Groups[1].Value!="text" ||
               m.Groups[3].Value!="}") return null;
            string text=StringValue(m.Groups[2].Value,true);
            if(text==null) return null;
            return "\""+text.Replace("\\","\\\\").Replace("\"","\\\"")+"\"";
        }

        private static bool GetNumber(string token, out double d)
        {
            return double.TryParse(token, NumberStyles.Float, Invariant, out d)
                   && !double.IsNaN(d) && !double.IsInfinity(d) && Math.Abs(d) <= 10000;
        }
        private static string Format(double number)
        {
            return number.ToString("0.###", Invariant);
        }

        internal static string Parse(string id, string body)
        {
            string profile;
            return Parse(id, body, out profile);
        }
        internal static string Parse(string id, string body, out string profile)
        {
            profile=null;
            string json = body.Trim();
            if (json.Length < 2 || json[0] != '{') return null;
            Dictionary<string,string> args = new Dictionary<string,string>(StringComparer.Ordinal);
            int pos = 1;
            while (true)
            {
                Match m = Pair.Match(json, pos);
                if (!m.Success || args.Count >= 11 || args.ContainsKey(m.Groups[1].Value)) return null;
                args.Add(m.Groups[1].Value, m.Groups[2].Value);
                pos += m.Length;
                if (m.Groups[3].Value == "}") break;
            }
            string outfit="", raw;
            if(args.TryGetValue("look",out raw))
            {
                int look;
                if(!int.TryParse(raw,NumberStyles.None,Invariant,out look) || look<0 || look>0x7fffff) return null;
                outfit=",\"look\":"+look.ToString(Invariant);
                args.Remove("look");
            }
            if(!args.ContainsKey("extra")) args.Add("extra","0");
            if (pos != json.Length || args.Count != 10 ||
                args.Keys.Any(k => k!="name" && k!="color" && k!="title" && k!="room" &&
                              k!="x" && k!="y" && k!="z" && k!="yaw" && k!="action" && k!="extra")) return null;
            string name=StringValue(args["name"]), title=StringValue(args["title"]),
                   room=StringValue(args["room"]), action=StringValue(args["action"]);
            int color, extra, center;
            double x,y,z,yaw;
            if (String.IsNullOrEmpty(name) || name.Length>16 || title==null || title.Length>24 ||
                room==null || (!Centers.TryGetValue(room,out center) && !Rooms.Contains(room)) || !Actions.Contains(action) ||
                !int.TryParse(args["color"],NumberStyles.None,Invariant,out color) || color<0 || color>31 ||
                !int.TryParse(args["extra"],NumberStyles.None,Invariant,out extra) || extra<0 || extra>3 ||
                !GetNumber(args["x"],out x) || !GetNumber(args["y"],out y) ||
                !GetNumber(args["z"],out z) || !GetNumber(args["yaw"],out yaw)) return null;

            if (center>0 && (Math.Abs(x-center)>16 || Math.Abs(z)>15 || y< -1 || y>10)) return null;

            // All interpolated strings were validated above. No raw request bytes are echoed.
            profile="\"id\":\""+id+"\",\"name\":\""+name+"\",\"color\":"+color.ToString(Invariant)+
                ",\"extra\":"+extra.ToString(Invariant)+",\"title\":\""+title+"\""+outfit;
            return "{"+profile+",\"room\":\""+room+"\",\"x\":"+Format(x)+",\"y\":"+Format(y)+
                ",\"z\":"+Format(z)+",\"yaw\":"+Format(yaw)+",\"action\":\""+action+"\"}";
        }
    }

    internal sealed class Request
    {
        internal string Method, Path, Key, Id;
        internal int Length;
        internal bool Keep;
        private readonly Dictionary<string,string> headers = new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
        private static readonly Regex ValidId = new Regex(@"\A[A-Za-z0-9_-]{8,32}\z",RegexOptions.CultureInvariant);
        internal bool PlayerId { get { return Id != null && ValidId.IsMatch(Id); } }
        internal string Header(string field)
        {
            string value; return headers.TryGetValue(field,out value) ? value : "";
        }

        internal bool Read(Stream input)
        {
            StringBuilder raw = new StringBuilder(768);
            long start=Room.Millis;
            while (raw.Length < 8192)
            {
                int c = input.ReadByte();
                if (c < 0) return false;
                if (c > 126 || (c<32 && c!=13 && c!=10 && c!=9) || Room.Millis-start>8500)
                    throw new InvalidDataException();
                raw.Append((char)c);
                int n=raw.Length;
                if (n>=4 && raw[n-1]=='\n' && raw[n-2]=='\r' && raw[n-3]=='\n' && raw[n-4]=='\r') break;
            }
            if (raw.Length >= 8192) throw new InvalidDataException();
            string[] lines=raw.ToString().Split(new[]{"\r\n"},StringSplitOptions.None);
            string[] first=lines[0].Split(' ');
            if (first.Length!=3 || first[2]!="HTTP/1.1" || first[1].Length>256) throw new InvalidDataException();
            Method=first[0];
            string[] path=first[1].Split('?');
            Path=path[0];
            if (path.Length>2) throw new InvalidDataException();
            if (path.Length==2) foreach (string item in path[1].Split('&'))
            {
                string[] pair=item.Split('=');
                if(pair.Length!=2) throw new InvalidDataException();
                if(pair[0]=="key" && Key==null) Key=pair[1];
                else if(pair[0]=="id" && Id==null) Id=pair[1];
                else throw new InvalidDataException();
            }
            for(int i=1;i<lines.Length-2;i++)
            {
                string line=lines[i];
                int at=line.IndexOf(':');
                if(at<1 || line.IndexOfAny(new[]{'\r','\n'})>=0) throw new InvalidDataException();
                string name=line.Substring(0,at);
                if(name.Any(c=>!char.IsLetterOrDigit(c) && c!='-') || headers.ContainsKey(name))
                    throw new InvalidDataException();
                headers.Add(name,line.Substring(at+1).Trim());
            }
            if (headers.ContainsKey("Transfer-Encoding") || headers.ContainsKey("Expect") ||
                (headers.ContainsKey("Content-Length") &&
                 !Int32.TryParse(Header("Content-Length"),NumberStyles.None,CultureInfo.InvariantCulture,out Length)))
                throw new InvalidDataException();
            if (Method!="POST" && Length!=0) throw new InvalidDataException();
            Keep=!String.Equals(Header("Connection"),"close",StringComparison.OrdinalIgnoreCase);
            return true;
        }
    }


    internal sealed class Room : IDisposable
    {
        internal const string PageName="云游大工.html";
        private const int MaxPeers=16;
        private static readonly Stopwatch Clock = Stopwatch.StartNew();
        internal static long Millis { get { return Clock.ElapsedMilliseconds; } }
        private static readonly UTF8Encoding Utf8 = new UTF8Encoding(false,true);
        private static readonly byte[] Ping = Encoding.ASCII.GetBytes(": ping\n\n");
        private const string BaseHeaders="Cache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\n";
        private static long UnixMillis
        {
            get { return (DateTime.UtcNow.Ticks - 621355968000000000L) / TimeSpan.TicksPerMillisecond; }
        }
        private static byte[] EventOpening()
        {
            return Encoding.ASCII.GetBytes(
                "HTTP/1.1 200 OK\r\nContent-Type: text/event-stream; charset=utf-8\r\n"+BaseHeaders+
                "X-Campus-Time: "+UnixMillis.ToString(CultureInfo.InvariantCulture)+"\r\n"+
                "Connection: close\r\n\r\nretry: 1800\n\n");
        }

        private sealed class Peer
        {
            internal string Ip, Session, Pose, Profile;
            internal TcpClient Stream;
            internal long Active, LastPost;
            internal long LastChat=-1000;
            internal readonly Queue<byte[]> Pending = new Queue<byte[]>();
        }
        private sealed class Failure
        {
            internal int Count;
            internal long Time;
        }

        private readonly object gate = new object();
        private readonly Dictionary<string,Peer> peers = new Dictionary<string,Peer>();
        private readonly Dictionary<string,Failure> failures = new Dictionary<string,Failure>();
        private readonly HashSet<TcpClient> sockets = new HashSet<TcpClient>();
        private readonly List<TcpListener> listeners = new List<TcpListener>();
        private readonly byte[] page, compressed;
        private byte[] packet;
        private bool dirty;
        private volatile bool alive;
        internal readonly string Key;
        internal readonly int Port;
        internal readonly string ShareUrl, LocalUrl;
        internal int Count { get { lock(gate) return peers.Count; } }
        internal bool Running { get { return alive; } }

        private static string RoomCode()
        {
            using (var rng = new RNGCryptoServiceProvider())
            {
                byte[] b=new byte[4];
                uint n;
                const uint range=900000;
                do { rng.GetBytes(b); n=BitConverter.ToUInt32(b,0); }
                while(n>=UInt32.MaxValue-UInt32.MaxValue%range);
                return (100000+n%range).ToString(CultureInfo.InvariantCulture);
            }
        }

        private static void StartWorker(ThreadStart work)
        {
            Thread thread=new Thread(work,384*1024);
            thread.IsBackground=true;
            thread.Start();
        }

        // App-side asset path is a constant. The requested URL is never used as a local path.
        internal Room(AddressChoice choice)
        {
            string path=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,PageName);
            var file=new FileInfo(path);
            if(!file.Exists || (file.Attributes & FileAttributes.ReparsePoint)!=0)
                throw new FileNotFoundException("请把联机房主程序和「云游大工.html」放在同一个文件夹中。");
            if (file.Length<1 || file.Length>96L*1024L*1024L)
                throw new InvalidDataException("校园页面大小异常，请使用完整的「云游大工.html」。");
            page=File.ReadAllBytes(path);
            using (var bytes=new MemoryStream())
            {
                using(var gzip=new GZipStream(bytes,CompressionLevel.Fastest,true)) gzip.Write(page,0,page.Length);
                compressed=bytes.ToArray();
            }
            if(choice==null || !choice.Accepts(choice.IP))
                throw new InvalidOperationException("请从列表中选择本机地址或当前局域网的私有 IPv4 地址。");
            Key=RoomCode();
            try
            {
                TcpListener first=Bind(choice.IP,0);
                Port=((IPEndPoint)first.LocalEndpoint).Port;
                TcpListener second=choice.Local?null:Bind(IPAddress.Loopback,Port);
                string suffix=":"+Port.ToString(CultureInfo.InvariantCulture)+"/?key="+Key;
                LocalUrl="http://127.0.0.1"+suffix;
                ShareUrl="http://"+choice.IP+suffix;
                packet=Snapshot();
                alive=true;
                StartWorker(delegate { Accept(first,choice); });
                if (second!=null) StartWorker(delegate { Accept(second,AddressChoice.Loopback()); });
                StartWorker(Ticker);
            }
            catch { Dispose(); throw; }
        }

        private TcpListener Bind(IPAddress address,int port)
        {
            var server=new TcpListener(address,port);
            server.ExclusiveAddressUse=true;
            listeners.Add(server);
            server.Start(24);
            return server;
        }

        private void Accept(TcpListener server, AddressChoice choice)
        {
            string host=choice.IP+":"+Port.ToString(CultureInfo.InvariantCulture);
            while(alive)
            {
                TcpClient client=null;
                try
                {
                    client=server.AcceptTcpClient();
                    IPAddress address=((IPEndPoint)client.Client.RemoteEndPoint).Address;
                    if (!choice.Accepts(address)) { client.Close(); continue; }
                    string remote=address.ToString();
                    lock (gate)
                    {
                        if(!alive || sockets.Count>=96) { client.Close(); continue; }
                        sockets.Add(client);
                    }
                    TcpClient accepted=client;
                    StartWorker(delegate { Serve(accepted,host,remote); });
                }
                catch(ObjectDisposedException) { break; }
                catch(InvalidOperationException) { break; }
                catch(SocketException)
                {
                    if(client!=null) client.Close();
                    if(!alive) break;
                    Thread.Sleep(120);
                }
            }
        }

        private static void Send(Stream output,byte[] data)
        {
            output.Write(data,0,data.Length);
        }

        private static void Reply(Stream output,int code,string reason,bool keep)
        {
            bool empty=code==204;
            byte[] body=empty?new byte[0]:Utf8.GetBytes(code==403 ?
                "请从房主那里获取本次房间的完整地址。房间关闭后原地址失效。" : reason);
            string header="HTTP/1.1 "+code+" "+reason+"\r\n"+
                (empty ? "" : "Content-Type: text/plain; charset=utf-8\r\nContent-Length: "+body.Length+"\r\n")+
                "Cache-Control: no-store\r\nConnection: "+(keep?"keep-alive":"close")+"\r\n\r\n";
            Send(output,Encoding.ASCII.GetBytes(header));
            if (!empty) Send(output,body);
        }
        private static void Error(Stream output,int code,string reason) { Reply(output,code,reason,false); }

        private bool Allowed(string ip, string code)
        {
            lock(gate)
            {
                Failure f;
                if(failures.TryGetValue(ip,out f) && Millis-f.Time>=30000)
                {
                    failures.Remove(ip); f=null;
                }
                if (f!=null && f.Count>=12) return false;
                if(code==Key) return true;
                if(f==null)
                {
                    if(failures.Count>=256) return false;
                    failures[ip]=f=new Failure{Time=Millis};
                }
                f.Count++;
                return false;
            }
        }

        private void Serve(TcpClient client, string host, string ip)
        {
            try
            {
                client.NoDelay=true;
                client.ReceiveTimeout=10000;
                client.SendTimeout=12000;
                NetworkStream output=client.GetStream();
                // Keep a single read buffer across the small, frequent POSTs on a persistent connection.
                BufferedStream input=new BufferedStream(output,4096);
                for(int round=0; alive && round<1024;round++)
                {
                    var r=new Request();
                    try { if(!r.Read(input)) return; }
                    catch(InvalidDataException) { Error(output,400,"Bad Request"); return; }
                    if (r.Header("Host")!=host ||
                        (r.Header("Origin")!="" && r.Header("Origin")!="http://"+host))
                    { Error(output,403,"Forbidden"); return; }
                    if (r.Method=="GET" && r.Path=="/favicon.ico") { Reply(output,204,"No Content",false); return; }
                    if(!Allowed(ip,r.Key)) { Error(output,403,"Forbidden"); return; }
                    if(r.Length<0 || r.Length>2048) { Error(output,413,"Request Too Large"); return; }
                    if(r.Path=="/" && r.Method=="GET" && r.Id==null)
                    {
                        bool zip=Regex.IsMatch(r.Header("Accept-Encoding"),@"(?:^|,)\s*gzip\s*(?:,|$)",RegexOptions.IgnoreCase);
                        byte[] data=zip?compressed:page;
                        string headers="HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\n"+
                            "Vary: Accept-Encoding\r\n"+(zip ? "Content-Encoding: gzip\r\n" : "")+
                            "Content-Length: "+data.Length+"\r\n"+BaseHeaders+
                            "X-Frame-Options: DENY\r\n"+
                            "Content-Security-Policy: base-uri 'none'; frame-ancestors 'none'; connect-src 'self' data: blob:\r\n"+
                            "Connection: close\r\n\r\n";
                        Send(output,Encoding.ASCII.GetBytes(headers)); Send(output,data); return;
                    }
                    if (r.Path!="/events" && r.Path!="/sync" && r.Path!="/chat" && r.Path!="/leave")
                    { Error(output,404,"Not Found"); return; }
                    string session=r.Header("X-Campus-Session");
                    if(session!="" && !Regex.IsMatch(session,@"\A[0-9a-f]{32}\z"))
                    { Error(output,400,"Bad Session"); return; }
                    if(!r.PlayerId) { Error(output,400,"Bad Player ID"); return; }
                    if(r.Path=="/events" && r.Method=="GET")
                    {
                        client.SendTimeout=3500;
                        Subscribe(client,output,r.Id,ip,session);
                        return;
                    }
                    if(r.Method!="POST" || r.Path=="/events") { Error(output,405,"Method Not Allowed"); return; }
                    if(r.Path=="/leave")
                    {
                        if(r.Length!=0) { Error(output,400,"Empty Body Required"); return; }
                        if(Leave(r.Id,ip,session)) Reply(output,204,"No Content",false);
                        else Error(output,409,"Open Event Stream First");
                        return;
                    }
                    if (!String.Equals(r.Header("Content-Type").Split(';')[0].Trim(),"application/json",StringComparison.OrdinalIgnoreCase))
                    { Error(output,415,"JSON Required"); return; }
                    var bytes=new byte[r.Length];
                    int n=0;
                    long start=Millis;
                    while(n<bytes.Length)
                    {
                        int got=input.Read(bytes,n,bytes.Length-n);
                        if(got<=0 || Millis-start>7500) return;
                        n+=got;
                    }
                    string payload=null, profile=null;
                    bool chat=r.Path=="/chat";
                    try
                    {
                        string body=Utf8.GetString(bytes);
                        payload=chat?Pose.ParseChat(body):Pose.Parse(r.Id,body,out profile);
                    }
                    catch(DecoderFallbackException) { }
                    catch(RegexMatchTimeoutException) { }
                    if(payload==null) { Error(output,422,"Invalid Player Data"); return; }
                    int result=chat ? Chat(r.Id,ip,session,payload) : Update(r.Id,ip,session,payload,profile);
                    if(result==409) { Error(output,409,"Open Event Stream First"); return; }
                    bool keep=r.Keep && round<1023;
                    if(result==429) Reply(output,429,"Too Many Updates",keep);
                    else Reply(output,204,"No Content",keep);
                    if(!keep) return;
                }
            }
            catch (IOException) { }
            catch (SocketException) { }
            catch (ObjectDisposedException) { }
            catch (InvalidOperationException) { /* Socket closed just before the stream was opened. */ }
            finally
            {
                lock(gate) sockets.Remove(client);
                try { client.Close(); } catch(SocketException) { }
            }
        }

        private int Update(string id,string ip,string session,string state,string profile)
        {
            lock(gate)
            {
                Peer p;
                if(!peers.TryGetValue(id,out p) || p.Ip!=ip || p.Session!=session) return 409;
                long now=Millis;
                if(now-p.LastPost<65) return 429;
                p.Active=p.LastPost=now;
                if(p.Pose!=state) { p.Pose=state; p.Profile=profile; dirty=true; }
                return 204;
            }
        }

        private int Chat(string id,string ip,string session,string text)
        {
            lock(gate)
            {
                Peer p;
                if(session=="" || !peers.TryGetValue(id,out p) || p.Ip!=ip ||
                   p.Session!=session || p.Profile==null) return 409;
                long now=Millis;
                if(now-p.LastChat<1000) return 429;
                p.Active=p.LastChat=now;
                byte[] msg=Utf8.GetBytes("data: {\"chat\":{"+p.Profile+",\"text\":"+text+"}}\n\n");
                // One immutable payload, only for currently subscribed tabs.
                foreach(var target in peers.Values)
                {
                    if(target.Session=="") continue; // Legacy pose-only protocol.
                    if(target.Pending.Count>=64) target.Pending.Dequeue();
                    target.Pending.Enqueue(msg);
                }
                Monitor.PulseAll(gate);
                return 204;
            }
        }

        private bool Leave(string id,string ip,string session)
        {
            Peer previous;
            lock(gate)
            {
                if(!peers.TryGetValue(id,out previous) || previous.Ip!=ip || previous.Session!=session) return false;
                peers.Remove(id); dirty=true;
                Monitor.PulseAll(gate);
            }
            previous.Stream.Close();
            return true;
        }

        private byte[] Snapshot()
        {
            string players=String.Join(",",peers.Values.Where(p=>p.Pose!=null).Select(p=>p.Pose));
            return Utf8.GetBytes("data: {\"players\":["+players+"],\"looks\":1,\"time\":"+UnixMillis.ToString(CultureInfo.InvariantCulture)+"}\n\n");
        }

        // Throttling after aggregation keeps every client on the same snapshot.
        // Idle peers cost a 4 s SSE comment, rather than serialising the full roster each frame.
        private void Ticker()
        {
            while(alive)
            {
                Thread.Sleep(125);
                lock(gate)
                {
                    if(!alive) return;
                    if(dirty)
                    {
                        packet=Snapshot(); dirty=false;
                        Monitor.PulseAll(gate);
                    }
                }
            }
        }

        private void Subscribe(TcpClient client,Stream output,string id,string ip,string session)
        {
            var self=new Peer { Ip=ip,Session=session,Stream=client,Active=Millis,LastPost=-100 };
            Peer previous;
            int error=0;
            lock(gate)
            {
                peers.TryGetValue(id,out previous);
                if(previous!=null && (previous.Ip!=ip || previous.Session!=session)) error=409;
                else if(previous==null && peers.Count>=MaxPeers) error=503;
                else
                {
                    if(previous!=null)
                    {
                        self.Pose=previous.Pose; self.Profile=previous.Profile;
                        self.LastChat=previous.LastChat;
                    }
                    peers[id]=self;
                }
            }
            if(error!=0) { Error(output,error,error==503?"Room Full":"Duplicate Player"); return; }
            try
            {
                if(previous!=null) previous.Stream.Close();
                Send(output,EventOpening());
                byte[] last=null;
                long sent=0;
                while(alive)
                {
                    byte[] next, message;
                    lock(gate)
                    {
                        if(packet==last && self.Pending.Count==0) Monitor.Wait(gate,700);
                        Peer current;
                        if(!alive || !peers.TryGetValue(id,out current) || current!=self || Millis-self.Active>75000) break;
                        next=packet;
                        message=self.Pending.Count==0 ? null : self.Pending.Dequeue();
                    }
                    Socket socket=client.Client;
                    if(socket==null || socket.Poll(0,SelectMode.SelectRead)) break;
                    if(next!=last || Millis-sent>=4000)
                    {
                        Send(output,next==last ? Ping : next);
                        last=next; sent=Millis;
                    }
                    if(message!=null) { Send(output,message); sent=Millis; }
                }
            }
            finally
            {
                lock(gate)
                {
                    Peer current;
                    if(peers.TryGetValue(id,out current) && current==self) { peers.Remove(id); dirty=true; }
                }
            }
        }

        public void Dispose()
        {
            TcpClient[] open;
            lock(gate)
            {
                alive=false;
                open=sockets.ToArray();
                peers.Clear(); failures.Clear();
                Monitor.PulseAll(gate);
            }
            foreach (var listener in listeners)
                try { listener.Stop(); } catch(SocketException) { }
            foreach (var client in open)
                try { client.Close(); } catch(SocketException) { }
        }
    }


#if !LAN_HEADLESS
    internal sealed class HostWindow : Form
    {
        private Room room;
        private readonly ComboBox networks;
        private readonly Button refresh,start,copy,play;
        private readonly Label title,help,code,online,message;
        private readonly TextBox url;
        private readonly System.Windows.Forms.Timer ticker;
        private static readonly Color Ink=Color.FromArgb(24,54,67);
        private static readonly Color Subtle=Color.FromArgb(72,97,106);
        private static readonly Color Accent=Color.FromArgb(20,109,100);
        private static readonly Color Paper=Color.FromArgb(244,248,247);

#if !LAN_TEST
        [STAThread]
        private static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new HostWindow());
        }
#else
        // Exercise the same controls without showing a window. Test builds have no network choices.
        internal static bool CheckLoopbackControls()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            using(var ui=new HostWindow())
            {
                try
                {
                    ui.CreateControl();
                    if(ui.networks.Items.Count!=1 || ui.networks.SelectedIndex!=0 ||
                        ui.play.Enabled || ui.copy.Enabled || ui.room!=null) return false;
                    ui.OpenRoom();
                    if(ui.room==null || !ui.room.Running || !ui.url.Text.StartsWith("http://127.0.0.1:") ||
                       !ui.play.Enabled || !ui.copy.Enabled || ui.networks.Enabled ||
                       ui.code.Text.Replace(" ","")!=ui.room.Key) return false;
                    Size address=TextRenderer.MeasureText("http://192.168.255.255:65535/?key=888888",ui.url.Font);
                    Size digits=TextRenderer.MeasureText("8 8 8 8 8 8",ui.code.Font);
                    if(address.Width>ui.url.Width || digits.Width>ui.code.Width) return false;
                    ui.CloseRoom();
                    return ui.url.Text=="" && ui.room==null && ui.networks.Enabled;
                }
                finally
                {
                    ui.ticker.Dispose();
                    if(ui.room!=null) ui.room.Dispose();
                }
            }
        }
#endif

        private Label Caption(Control parent,string text,int x,int y,int w,int h,float size,Color color,bool bold)
        {
            var item=new Label {
                Text=text, ForeColor=color, AutoSize=false, BackColor=Color.Transparent,
                TextAlign=ContentAlignment.MiddleLeft, UseMnemonic=false,
                Font=new Font("Microsoft YaHei UI",size,bold?FontStyle.Bold:FontStyle.Regular,GraphicsUnit.Pixel)
            };
            item.SetBounds(x,y,w,h);
            parent.Controls.Add(item);
            return item;
        }
        private Button ActionButton(string text,int x,int y,int w,int h,bool primary)
        {
            var item=new Button {
                Text=text, FlatStyle=FlatStyle.Flat, BackColor=primary?Accent:Color.White,
                ForeColor=primary?Color.White:Ink, Cursor=Cursors.Hand,
                Font=new Font("Microsoft YaHei UI",16f,FontStyle.Bold,GraphicsUnit.Pixel),
                UseVisualStyleBackColor=false
            };
            item.FlatAppearance.BorderSize=primary?0:1;
            item.FlatAppearance.BorderColor=Color.FromArgb(202,215,211);
            item.SetBounds(x,y,w,h);
            Controls.Add(item);
            return item;
        }

        private HostWindow()
        {
            Text="云游大工 · 联机房主";
            StartPosition=FormStartPosition.CenterScreen;
            FormBorderStyle=FormBorderStyle.FixedSingle;
            MaximizeBox=false;
            BackColor=Paper;
            ClientSize=new Size(720,550);
            AutoScaleDimensions=new SizeF(96f,96f);
            AutoScaleMode=AutoScaleMode.Dpi;
            Font=new Font("Microsoft YaHei UI",15f,FontStyle.Regular,GraphicsUnit.Pixel);
            var banner=new Panel{BackColor=Ink};
            banner.SetBounds(0,0,720,100);
            Controls.Add(banner);
            title=Caption(banner,"云游大工 · 和同学一起逛",31,11,557,48,28,Color.White,true);
            Caption(banner,"凌水主校区     /     局域网房间     /     最多 16 人",33,55,515,32,15,Color.FromArgb(186,219,215),false);
            online=Caption(banner,"未开房",560,29,128,42,20,Color.FromArgb(167,229,201),true);
            online.TextAlign=ContentAlignment.MiddleRight;
            Caption(this,"选择本机或与同学连接的同一局域网",32,111,628,34,16,Ink,true);
            networks=new ComboBox {
                DropDownStyle=ComboBoxStyle.DropDownList, IntegralHeight=true,
                Font=new Font("Microsoft YaHei UI",16f,FontStyle.Regular,GraphicsUnit.Pixel)
            };
            networks.SetBounds(32,155,407,35);
            networks.DropDownWidth=535;
            Controls.Add(networks);
            refresh=ActionButton("刷新",449,150,81,41,false);
            start=ActionButton("创建房间",540,150,148,41,true);
            var card=new Panel{BackColor=Color.White};
            card.SetBounds(32,208,656,171);
            Controls.Add(card);
            Caption(card,"房间码",18,10,78,56,16,Subtle,true);
            code=Caption(card,"— — — — — —",105,4,272,66,33,Accent,true);
            help=Caption(card,"房间尚未启动",383,14,250,46,15,Subtle,false);
            help.TextAlign=ContentAlignment.MiddleRight;
            Caption(card,"完整房间地址",18,70,577,30,14,Subtle,false);
            url=new TextBox {
                BorderStyle=BorderStyle.None, ReadOnly=true, BackColor=Color.White,
                Font=new Font("Consolas",25f,FontStyle.Bold,GraphicsUnit.Pixel),
                ForeColor=Ink, TabStop=false
            };
            url.SetBounds(19,107,618,42);
            card.Controls.Add(url);
            play=ActionButton("我也进入校园",32,394,317,49,true);
            copy=ActionButton("复制完整地址",367,394,321,49,false);
            message=Caption(this,"",32,451,660,37,14,Accent,true);
            Caption(this,"只邀请信任的同学。房间码用于防止误入，局域网传输未加密。",32,486,656,26,14,Subtle,false);
            Caption(this,"部分校园网络会隔离设备。程序不修改防火墙，关闭窗口即停止房间。",32,512,663,24,14,Subtle,false);
            refresh.Click+=delegate { LoadChoices(); };
            start.Click+=delegate { if(room==null) OpenRoom(); else CloseRoom(); };
            copy.Click+=delegate {
                if(room==null) return;
                try
                {
                    Clipboard.SetText(room.ShareUrl);
                    message.Text="地址已复制。请在同一局域网的浏览器中打开完整链接。";
                }
                catch
                {
                    url.Focus(); url.SelectAll();
                    message.Text="剪贴板暂时不可用，请按 Ctrl + C 复制所选地址。";
                }
            };
            play.Click+=delegate {
                if(room==null) return;
                // The in-game invite button copies the current room URL. A LAN host must
                // open the same shareable address as their classmates, not loopback.
                try { Process.Start(new ProcessStartInfo(room.ShareUrl) { UseShellExecute=true }); }
                catch { message.Text="无法打开默认浏览器，请复制上方地址后手动打开。"; }
            };
            ticker=new System.Windows.Forms.Timer { Interval=600 };
            ticker.Tick+=delegate { if(room!=null) online.Text=room.Count+" / 16 人"; };
            ticker.Start();
            FormClosed+=delegate { ticker.Dispose(); if(room!=null) room.Dispose(); };
            LoadChoices();
            ResetFields();
        }

        private void LoadChoices()
        {
            List<AddressChoice> choices;
#if LAN_TEST
            choices=new List<AddressChoice>{AddressChoice.Loopback()};
#else
            try { choices=AddressChoice.ReadLocalChoices(); }
            catch { choices=new List<AddressChoice>{AddressChoice.Loopback()}; }
#endif
            networks.DataSource=choices;
            networks.SelectedIndex=0;
            message.Text=choices.Count==1 ? "未找到可选的私有 IPv4 地址。连接可信 Wi-Fi 后可点刷新。" :
                "和同学一起玩时，先从列表选择你们连接的 Wi-Fi 或有线网。";
        }

        private void ResetFields()
        {
            title.Text="云游大工 · 和同学一起逛";
            code.Text="— — — — — —";
            help.Text="房间尚未启动";
            online.Text="未开房";
            url.Text="";
            networks.Enabled=refresh.Enabled=true;
            start.Text="创建房间";
            play.Enabled=copy.Enabled=false;
        }
        private void OpenRoom()
        {
            AddressChoice selected=networks.SelectedItem as AddressChoice;
            if (selected==null) return;
            start.Enabled=false;
            try
            {
                room=new Room(selected);
                networks.Enabled=refresh.Enabled=false;
                copy.Enabled=play.Enabled=true; start.Text="关闭房间";
                code.Text=String.Join(" ",room.Key.Select(c=>c.ToString()));
                title.Text="云游大工 · 等你来逛";
                help.Text=selected.Local ? "仅本机可见" : "限所选网络的同一子网";
                online.Text="0 / 16 人";
                url.Text=room.ShareUrl;
                url.Select(0,0);
                message.Text=selected.Local ? "此地址只能在本机使用。联机时请关闭房间并选择同学所在的网络。" :
                    "请保留此窗口并分享完整地址。进入校园后，在联机面板加入房间。";
            }
            catch(FileNotFoundException ex) { message.Text=ex.Message; }
            catch(InvalidDataException ex) { message.Text=ex.Message; }
            catch(SocketException) { message.Text="无法启动该地址。请刷新网络列表后重新选择，再创建房间。"; }
            catch(Exception) { message.Text="启动失败，请检查同目录下的校园文件是否完整且可读。"; }
            finally { start.Enabled=true; }
        }
        private void CloseRoom()
        {
            if(room!=null) { room.Dispose(); room=null; }
            ResetFields();
            message.Text="房间已关闭。再次创建会获得新的房间地址与房间码。";
        }
    }
#endif
#if LAN_TEST


    // Local acceptance tests. This block is not compiled into the distributed executable.
    internal static class TestRoom
    {
        private static int port;
        private static string host, key, tail;
        private const string Good="{\"name\":\"同学甲\",\"color\":7,\"room\":\"read\",\"x\":33.5,\"y\":6.12,\"z\":211,\"yaw\":1.57,\"action\":\"wave\",\"title\":\"图书馆常客\"}";
        private const string Hello="{\"text\":\"到凌水湖拍照吧 👩‍🎓\"}";

        private static void Check(bool ok,string description)
        {
            if(!ok) throw new Exception("FAILED "+description);
            Console.WriteLine("PASS  "+description);
        }

        private static TcpClient Open(string url,string json=null,string origin=null)
        {
            var c=new TcpClient(AddressFamily.InterNetwork);
            c.ReceiveTimeout=c.SendTimeout=3500; c.NoDelay=true; c.Connect(IPAddress.Loopback,port);
            var stream=c.GetStream();
            byte[] body=Encoding.UTF8.GetBytes(json??"");
            string request=(json==null?"GET ":"POST ")+url+" HTTP/1.1\r\nHost: "+host+"\r\nConnection: close\r\n"+
                "X-Campus-Session: 1234567890abcdef1234567890abcdef\r\n"+
                "Origin: "+(origin??"http://"+host)+"\r\n"+
                (json==null?"":"Content-Type: application/json\r\nContent-Length: "+body.Length+"\r\n")+"\r\n";
            byte[] headers=Encoding.ASCII.GetBytes(request);
            stream.Write(headers,0,headers.Length);
            if(body.Length!=0) stream.Write(body,0,body.Length);
            return c;
        }

        private static string Read(string url,string json=null,string origin=null)
        {
            using(TcpClient c=Open(url,json,origin))
            using(var reader=new StreamReader(c.GetStream(),Encoding.UTF8))
            {
                return reader.ReadToEnd();
            }
        }
        private static int Status(string url,string json=null,string origin=null)
        {
            return Int32.Parse(Read(url,json,origin).Substring(9,3));
        }

        private static string Snapshot(StreamReader reader)
        {
            for(int i=0; i<30; i++)
            {
                string line=reader.ReadLine();
                if(line==null) return "";
                if(line.StartsWith("data: ")) return line.Substring(6);
            }
            return "";
        }

        [STAThread]
        private static int Main(string[] args)
        {
            try
            {
#if !LAN_HEADLESS
                if(args.Length==0) Check(HostWindow.CheckLoopbackControls(),"host controls, room address sizing and shutdown");
#endif
                using (var room=new Room(AddressChoice.Loopback()))
                {
                    // Optional STDIN-bound local fixture for a real browser test.
                    if (args.Length==1 && args[0]=="--browser")
                    {
                        Console.WriteLine(room.LocalUrl);
                        Console.Out.Flush();
                        Console.ReadLine();
                        return 0;
                    }
                    port=room.Port; host="127.0.0.1:"+port; key=room.Key; tail="?key="+key+"&id=Campus_a";
                    Check(Regex.IsMatch(key,@"^[0-9]{6}$"),"six digits");
                    Check(Read("/?key="+key).Contains("DUT-LAN-TEST"),"fixed campus page");
                    Check(Status("/")==403 && Status("/?key=000000")==403,"no page without room code");
                    Check(Status("/other?key="+key)==404,"no additional assets");
                    Check(Status("/events"+tail,null,"http://127.0.0.1:1")==403,"restricted origin");
                    Check(Status("/sync"+tail,Good)==409,"subscribe before sync");
                    Check(Status("/chat"+tail,Hello)==409,"subscribe before chat");
                    Check(Pose.Parse("Campus_a",Good).Contains("\"extra\":0") &&
                        Pose.Parse("Campus_a",Good.Replace("}",",\"extra\":3}")).Contains("\"extra\":3"),"optional accessory");
                    Check(Pose.Parse("Campus_a",Good.Replace("}",",\"extra\":1,\"look\":5767177}")).Contains("\"look\":5767177") &&
                        Pose.Parse("Campus_a",Good.Replace("}",",\"look\":8388608}"))==null,"optional outfit");
                    foreach (string tag in new string[] { "lingread", "shuiyi", "future", "seven" })
                        Check(Pose.Parse("Campus_a",Good.Replace("read",tag))!=null,"independent interior " + tag);
                    string haiyu=Good.Replace("read","haiyu").Replace("33.5","6000").Replace("211","3");
                    Check(Pose.Parse("Campus_a",haiyu)!=null &&
                        Pose.Parse("Campus_a",haiyu.Replace("6000","5200"))==null,"independent interior haiyu");
                    string westfood=haiyu.Replace("haiyu","westfood").Replace("6000","6100");
                    Check(Pose.Parse("Campus_a",westfood)!=null &&
                        Pose.Parse("Campus_a",westfood.Replace("6100","6000"))==null,"independent interior westfood");
                    string westfood2=westfood.Replace("westfood","westfood2").Replace("6100","6200");
                    Check(Pose.Parse("Campus_a",westfood2)!=null &&
                        Pose.Parse("Campus_a",westfood2.Replace("6200","6100"))==null,"independent interior westfood2");
                    foreach (string tag in new string[] { "class", "class_two", "class_z1", "class_z2", "class_grad" })
                    {
                        string classroom=Good.Replace("read",tag).Replace("33.5","5200").Replace("211","3");
                        Check(Pose.Parse("Campus_a",classroom)!=null &&
                            Pose.Parse("Campus_a",classroom.Replace("5200","5100"))==null &&
                            Pose.Parse("Campus_a",Good.Replace("read",tag))==null,"lecture hall " + tag);
                    }
                    using(var first=Open("/events"+tail))
                    using(var stream=new StreamReader(first.GetStream(),Encoding.UTF8))
                    {
                        Check(Snapshot(stream).Contains("\"players\":[]"),"SSE initial frame");
                        Check(Status("/chat"+tail,Hello)==409,"pose before chat");
                        Check(Status("/sync"+tail,Good)==204,"pose accepted");
                        Check(Snapshot(stream).Contains("同学甲"),"UTF8 name and snapshot");
                        Check(Status("/sync"+tail,Good.Replace("wave","unknown"))==422,"action whitelist");
                        Check(Status("/sync"+tail,Good.Replace("33.5","1e999"))==422,"reject invalid coordinates");
                        Check(Status("/sync"+tail,Good.Replace("read","unknown"))==422,"room whitelist");
                        Check(Status("/sync"+tail,Good.Replace("同学甲","<tag>"))==422,"validated nickname");
                        Check(Status("/sync"+tail,Good.Replace("}"," ,\"extra\":4}"))==422,"bound accessory");
                        Check(Status("/sync"+tail,Good.Replace("}"," ,\"unknown\":1}"))==422,"closed schema");
                        Check(Status("/sync"+tail,new string('x',2100))==413,"bounded body");
                        Check(Status("/chat"+tail,Hello)==204,"single-line chat");
                        string chat=Snapshot(stream);
                        Check(chat.Contains("到凌水湖拍照吧 👩‍🎓") && chat.Contains("同学甲") &&
                              chat.Contains("图书馆常客") && !chat.Contains("players"),"UTF-8 chat and server identity");
                        Check(Status("/chat"+tail,Hello)==429,"chat rate limit");
                        Check(Status("/chat"+tail,"{\"text\":\"a\",\"name\":\"b\"}")==422,"reject client identity");
                        Check(Status("/chat"+tail,"{\"text\":\""+new string('字',121)+"\"}")==422,"chat length limit");
                        var others=new List<TcpClient>();
                        try
                        {
                            for(int n=1;n<16;n++)
                            {
                                var peer=Open("/events?key="+key+"&id=Peer_000"+n);
                                others.Add(peer);
                                if(!Snapshot(new StreamReader(peer.GetStream(),Encoding.UTF8)).Contains("同学甲"))
                                    throw new Exception("missing teammate");
                            }
                            Check(room.Count==16 && Status("/events?key="+key+"&id=Peer_0016")==503,"16 independent event streams, 17th declined");
                            Check(Status("/leave"+tail,"")==204 && room.Count==15,"explicit leave frees slot");
                        }
                        finally { foreach (var peer in others) peer.Close(); }
                    }
                    for(int i=0;i<25 && room.Count!=0;i++) Thread.Sleep(100);
                    Check(room.Count==0,"disconnected streams removed");
                }
                bool stopped=false;
                try { using (var again=new TcpClient()) again.Connect(IPAddress.Loopback,port); }
                catch(SocketException) { stopped=true; }
                Check(stopped,"no listener after shutdown");
                return 0;
            }
            catch(Exception ex) { Console.Error.WriteLine(ex); return 1; }
        }
    }
#endif
}

