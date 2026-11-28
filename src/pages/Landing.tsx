import { Link } from 'react-router-dom';
import { useData } from '../state/DataContext';

const TICKER = ['AUTOMATE THE PLAN', 'PROTECT THE BODY', 'KEEP CONTROL', 'LEAVE FREE TIME'];

export function Landing() {
  const { data } = useData();
  const start = data.meta.onboarded ? '/app' : '/setup';

  const jumpTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="df-landing">
      <header className="df-landing__nav">
        <div className="df-wordmark df-wordmark--landing">
          <span className="df-wordmark__main">DAYFLOW</span>
          <span className="df-wordmark__reg">®</span>
          <span className="df-wordmark__sub">TIME SYSTEM / 时间系统</span>
        </div>
        <nav className="df-landing__links" aria-label="页面导航">
          <a
            href="#system"
            onClick={(event) => {
              event.preventDefault();
              jumpTo('system');
            }}
          >
            SYSTEM / 系统
          </a>
          <a
            href="#principles"
            onClick={(event) => {
              event.preventDefault();
              jumpTo('principles');
            }}
          >
            PRINCIPLES / 原则
          </a>
        </nav>
        <Link className="df-landing__enter" to={start}>
          ENTER <span>↗</span>
        </Link>
      </header>

      <section className="df-hero">
        <div className="df-hero__type">
          <div className="df-hero__topline">
            <span className="df-kicker">DAILY PLANNING SYSTEM / 001</span>
            <span className="df-hero__year">2026</span>
          </div>
          <h1 className="df-hero__title">
            MAKE
            <br />
            <span className="df-hero__outline">TIME</span>
            <br />
            WORK
            <br />
            <em>FOR YOU.</em>
          </h1>
          <p className="df-hero__lede">
            DayFlow 是一套本地优先的智能日程系统。它不会把你的一天塞满，也不会用任务换取睡眠。
            它只做一件事：在固定事项、必要休息与真正重要的工作之间，找到真实的平衡。
          </p>
          <div className="df-hero__cta">
            <Link className="df-btn df-btn--red df-btn--lg" to={start}>
              <span className="df-btn__label">START PLANNING</span>
              <span className="df-btn__sub">开始规划</span>
            </Link>
            <a
              className="df-hero__link"
              href="#system"
              onClick={(event) => {
                event.preventDefault();
                jumpTo('system');
              }}
            >
              ↓ SEE THE SYSTEM
            </a>
          </div>
          <div className="df-hero__meta">
            <span>NO ACCOUNT</span>
            <span>NO CLOUD</span>
            <span>NO SURVEILLANCE</span>
          </div>
        </div>

        <div className="df-hero__art" aria-hidden="true">
          <div className="df-hero__disc">
            <span className="df-hero__disc-num">24</span>
            <span className="df-hero__disc-unit">H / DAY</span>
          </div>
          <div className="df-hero__slash" />
          <div className="df-hero__plate">
            <span>MAKE TIME</span>
            <span>WORK FOR YOU</span>
          </div>
          <div className="df-hero__ticks">
            {Array.from({ length: 12 }, (_, index) => (
              <span key={index}>{String(index + 1).padStart(2, '0')}</span>
            ))}
          </div>
          <div className="df-hero__caption">
            CONSTRUCTIVIST TIME MANAGEMENT
            <br />
            LOCAL-FIRST / 2026
          </div>
        </div>
      </section>

      <div className="df-ticker" aria-hidden="true">
        <div className="df-ticker__track">
          {[0, 1].map((copy) => (
            <div className="df-ticker__group" key={copy}>
              {TICKER.map((item) => (
                <span key={`${copy}-${item}`}>
                  {item} <i>■</i>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <section className="df-system" id="system">
        <div className="df-section-head">
          <span className="df-kicker">01 / THE SYSTEM / 系统</span>
          <h2 className="df-section-title">
            不是另一个
            <br />
            <em>待办清单</em>。
          </h2>
          <p className="df-section-lede">
            大多数工具只记录你想做的事。DayFlow 解决的是更困难的部分：这些事到底放进一天的哪里，
            以及当现实变化时，计划如何重新成立。
          </p>
        </div>

        <div className="df-system__grid">
          <article className="df-feature df-feature--red">
            <span className="df-feature__num">01</span>
            <h3>AUTO PLAN</h3>
            <p>
              真实运行的确定性排程算法。读取固定事项、睡眠、用餐、精力与截止日期，
              把任务放进真正可用的空档。
            </p>
            <span className="df-feature__tag">HEURISTIC ENGINE</span>
          </article>
          <article className="df-feature">
            <span className="df-feature__num">02</span>
            <h3>PROTECT</h3>
            <p>
              睡眠、用餐、锁定块和用户保留的自由时间不可被覆盖。任务太多时，系统会诚实地
              报告未安排原因，而不是偷偷压缩休息。
            </p>
            <span className="df-feature__tag">HARD CONSTRAINTS</span>
          </article>
          <article className="df-feature df-feature--ink">
            <span className="df-feature__num">03</span>
            <h3>CONTROL</h3>
            <p>
              拖动、缩放、锁定、取消安排。你的手动调整优先于自动结果，重新规划只动该动的部分。
            </p>
            <span className="df-feature__tag">HUMAN OVERRIDE</span>
          </article>
        </div>
      </section>

      <section className="df-principles" id="principles">
        <div className="df-principles__copy">
          <span className="df-kicker">02 / PRINCIPLES / 原则</span>
          <h2 className="df-section-title">
            时间不是
            <br />
            用来<em>填满</em>的。
          </h2>
          <p>
            DayFlow 的目标不是让你完成更多，而是让你在完成重要事情的同时，仍然拥有睡眠、
            休息和没有安排的时间。
          </p>
        </div>
        <ol className="df-principles__list">
          <li>
            <span>01</span>
            <strong>ARTIFICIAL URGENCY IS THE ENEMY.</strong>
            <p>优先级由紧急度、重要度、截止日期和任务形态共同决定，不是简单相加。</p>
          </li>
          <li>
            <span>02</span>
            <strong>REST IS INFRASTRUCTURE.</strong>
            <p>睡眠与用餐是硬约束。任何为了多排一个任务而占用它们的计划都是失败的。</p>
          </li>
          <li>
            <span>03</span>
            <strong>THE PLAN SERVES YOU.</strong>
            <p>你可以随时接管。锁定重要时间，拖走不合理的安排，或者让系统重新计算。</p>
          </li>
        </ol>
      </section>

      <section className="df-cta">
        <div className="df-cta__type">
          <span className="df-kicker">03 / BEGIN / 开始</span>
          <h2>
            MAKE TIME
            <br />
            WORK <em>FOR YOU.</em>
          </h2>
        </div>
        <div className="df-cta__side">
          <p>不需要账号，不需要云端。数据留在你的浏览器里，刷新不会丢失。</p>
          <Link className="df-btn df-btn--ink df-btn--lg" to={start}>
            <span className="df-btn__label">ENTER DAYFLOW</span>
            <span className="df-btn__sub">进入系统</span>
          </Link>
        </div>
      </section>

      <footer className="df-landing__foot">
        <span>DAYFLOW® / LOCAL-FIRST DAILY PLANNING</span>
        <span>SCHEMA V1 · BUILT FOR THE BROWSER</span>
        <Link to={start}>START →</Link>
      </footer>
    </div>
  );
}
