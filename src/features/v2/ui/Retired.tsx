import styles from './Journal.module.scss'

export const Retired = () => <main className={styles.app}>
    <section className={styles.empty}>
        <h1>이 링크는 더 이상 열리지 않아요</h1>
        <p>친구와 둘러보기에서 장소를 보는 기능은 종료됐어요.</p>
        <a href="/app">두리번으로 가기</a>
    </section>
</main>
