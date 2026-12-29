import { Input } from '@/components/ui/Field'
import { Button, FieldMessage } from '@/components/ui'

import { PLACE_REGISTRATION_COPY } from '../const/placeRegistrationPanel.const'
import type { ConfirmPlaceBarProps } from '../types/placeRegistrationPanel.types'

import styles from '../PlaceRegistrationPanel.module.scss'

export const ConfirmPlaceBar = ({
    confirmedPlace,
    isRegisteringKakaoPlace,
    kakaoRegistrationState,
    onClearSelectedPlace,
    registerKakaoAction,
}: ConfirmPlaceBarProps) => {
    return (
        <form action={registerKakaoAction} className={styles.confirmBar}>
            <Input
                name="providerPlaceId"
                type="hidden"
                value={confirmedPlace.id}
            />
            <Input name="name" type="hidden" value={confirmedPlace.name} />
            <Input
                name="category"
                type="hidden"
                value={confirmedPlace.category}
            />
            <Input
                name="providerCategoryName"
                type="hidden"
                value={confirmedPlace.providerCategoryName}
            />
            <Input
                name="address"
                type="hidden"
                value={confirmedPlace.address}
            />
            <Input
                name="roadAddress"
                type="hidden"
                value={confirmedPlace.roadAddress}
            />
            <Input
                name="latitude"
                type="hidden"
                value={confirmedPlace.latitude ?? ''}
            />
            <Input
                name="longitude"
                type="hidden"
                value={confirmedPlace.longitude ?? ''}
            />
            <Input
                name="placeUrl"
                type="hidden"
                value={confirmedPlace.placeUrl}
            />

            <div className={styles.confirmCopy}>
                <span>{PLACE_REGISTRATION_COPY.confirmPlace}</span>
                <strong>{confirmedPlace.name}</strong>
                <small>
                    {confirmedPlace.roadAddress ||
                        confirmedPlace.address ||
                        confirmedPlace.providerCategoryName}
                </small>
            </div>
            {kakaoRegistrationState.errorMessage ? (
                <FieldMessage variant="error">
                    {kakaoRegistrationState.errorMessage}
                </FieldMessage>
            ) : null}
            <div className={styles.confirmActions}>
                <Button
                    disabled={isRegisteringKakaoPlace}
                    onClick={onClearSelectedPlace}
                    type="button"
                    variant="secondary"
                >
                    {PLACE_REGISTRATION_COPY.selectAnother}
                </Button>
                <Button
                    disabled={isRegisteringKakaoPlace}
                    isLoading={isRegisteringKakaoPlace}
                    type="submit"
                >
                    {isRegisteringKakaoPlace
                        ? PLACE_REGISTRATION_COPY.registering
                        : PLACE_REGISTRATION_COPY.submitSelectedPlace}
                </Button>
            </div>
        </form>
    )
}
